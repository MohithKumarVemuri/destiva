import { and, eq, gt, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { bookings, events, organizers, savedItems, sessions, users, profiles } from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { logServerEvent } from "@/server/modules/observability/logger";

export class AccountDeletionError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = "ACCOUNT_DELETE_ERROR") {
    super(message);
    this.name = "AccountDeletionError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Safely deactivates and anonymises a user's personal profile after ensuring
 * there are no active upcoming confirmed bookings or upcoming organiser obligations.
 * Immutable financial ledger and audit references are preserved.
 */
export async function deactivateAndAnonymizeUser(
  db: AppDatabase,
  userId: string,
): Promise<{ deactivated: true }> {
  const now = new Date();

  await db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select({
        id: users.id,
        isActive: users.isActive,
        isDemoAccount: users.isDemoAccount,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existingUser) {
      throw new AccountDeletionError("Account not found.", 404, "NOT_FOUND");
    }

    if (existingUser.isDemoAccount) {
      throw new AccountDeletionError(
        "Shared sample accounts cannot be deactivated.",
        400,
        "DEMO_ACCOUNT_PROTECTED",
      );
    }

    // Prevent orphan obligations on upcoming confirmed bookings
    const activeUpcomingBookings = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .innerJoin(events, eq(bookings.eventId, events.id))
      .where(
        and(
          eq(bookings.userId, userId),
          eq(bookings.status, "confirmed"),
          gt(events.endAt, now),
        ),
      )
      .limit(1);

    if (activeUpcomingBookings.length > 0) {
      throw new AccountDeletionError(
        "Cancel or complete your upcoming confirmed bookings before deactivating your account.",
        409,
        "ACTIVE_UPCOMING_BOOKINGS",
      );
    }

    // Prevent hosts from deleting accounts while future published events exist
    const activeHostedEvents = await tx
      .select({ id: events.id })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(
        and(
          eq(organizers.ownerUserId, userId),
          inArray(events.status, ["published", "full"]),
          gt(events.endAt, now),
        ),
      )
      .limit(1);

    if (activeHostedEvents.length > 0) {
      throw new AccountDeletionError(
        "Unpublish or conclude your upcoming hosted experiences before deactivating your account.",
        409,
        "ACTIVE_HOSTED_EVENTS",
      );
    }

    await tx
      .update(users)
      .set({
        isActive: false,
        email: `deleted-${userId}@anonymized.invalid`,
        updatedAt: now,
      })
      .where(eq(users.id, userId));

    await tx
      .update(profiles)
      .set({
        displayName: "Deleted Account",
        avatarUrl: null,
        preferences: {
          notificationsEmail: false,
          weeklyDigestOptIn: false,
          savedUpdatesOptIn: false,
          reengagementOptIn: false,
        },
        updatedAt: now,
      })
      .where(eq(profiles.userId, userId));

    await tx.delete(savedItems).where(eq(savedItems.userId, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: userId,
      action: "account.deactivated_anonymized",
      targetType: "user",
      targetId: userId,
    });
  });

  logServerEvent("info", "account.deactivated", { userId });
  return { deactivated: true };
}
