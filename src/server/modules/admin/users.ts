import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import { cities, profiles, userRoles, users, type AppRole } from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";

export class AdminUserError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AdminUserError";
    this.statusCode = statusCode;
  }
}

export interface AdminUserSummaryDto {
  id: string;
  email: string;
  displayName: string;
  cityName: string | null;
  isActive: boolean;
  emailVerified: boolean;
  isDemoAccount: boolean;
  roles: AppRole[];
  createdAt: string;
}

const adminUserActionSchema = z.object({
  userId: z.string().uuid("Select a valid user."),
  action: z.enum(["set_active", "grant_role", "revoke_role"]),
  isActive: z.boolean().optional(),
  role: z.enum(["attendee", "organiser", "venue_manager", "admin"]).optional(),
  note: z.string().trim().max(300).optional(),
});

/**
 * Lists users for Admin User Management without exposing password hashes,
 * session tokens, or private payment secrets.
 */
export async function listAdminUsers(
  db: AppDatabase,
  limit = 100,
): Promise<AdminUserSummaryDto[]> {
  const userRows = await db
    .select({
      id: users.id,
      email: users.email,
      isActive: users.isActive,
      emailVerified: users.emailVerified,
      isDemoAccount: users.isDemoAccount,
      createdAt: users.createdAt,
      displayName: profiles.displayName,
      cityName: cities.name,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .leftJoin(cities, eq(profiles.cityId, cities.id))
    .orderBy(desc(users.createdAt))
    .limit(limit);

  const roleRows = await db
    .select({
      userId: userRoles.userId,
      role: userRoles.role,
      status: userRoles.status,
    })
    .from(userRoles)
    .where(eq(userRoles.status, "active"));

  const rolesByUser = new Map<string, AppRole[]>();
  for (const r of roleRows) {
    const list = rolesByUser.get(r.userId) ?? [];
    list.push(r.role);
    rolesByUser.set(r.userId, list);
  }

  return userRows.map((u) => ({
    id: u.id,
    email: u.email,
    displayName: u.displayName ?? "DESTIVA Member",
    cityName: u.cityName ?? null,
    isActive: u.isActive,
    emailVerified: u.emailVerified,
    isDemoAccount: u.isDemoAccount,
    roles: rolesByUser.get(u.id) ?? ["attendee"],
    createdAt: u.createdAt.toISOString(),
  }));
}

/**
 * Admin-only mutation for user activation status and role assignments.
 * Prevents self-lockout and writes an immutable audit log entry.
 */
export async function updateAdminUserRoleOrStatus(
  db: AppDatabase,
  params: {
    actorUserId: string;
    rawInput: unknown;
  },
): Promise<{ userId: string; roles: AppRole[]; isActive: boolean }> {
  const input = adminUserActionSchema.parse(params.rawInput);
  const now = new Date();

  const [target] = await db
    .select({ id: users.id, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, input.userId))
    .limit(1);

  if (!target) {
    throw new AdminUserError("Target user not found.", 404);
  }

  let nextActive = target.isActive;

  if (input.action === "set_active") {
    if (typeof input.isActive !== "boolean") {
      throw new AdminUserError("Specify isActive boolean.", 400);
    }
    if (target.id === params.actorUserId && !input.isActive) {
      throw new AdminUserError("You cannot deactivate your own admin account.", 400);
    }
    await db
      .update(users)
      .set({ isActive: input.isActive, updatedAt: now })
      .where(eq(users.id, target.id));
    nextActive = input.isActive;

    await recordAuditLog(db, {
      actorUserId: params.actorUserId,
      action: "admin.user_status_updated",
      targetType: "user",
      targetId: target.id,
      metadata: { isActive: input.isActive, note: input.note ?? null },
    });
  } else {
    if (!input.role) {
      throw new AdminUserError("Select a role to update.", 400);
    }

    if (input.action === "grant_role") {
      await db
        .insert(userRoles)
        .values({
          userId: target.id,
          role: input.role,
          status: "active",
          grantedBy: params.actorUserId,
        })
        .onConflictDoUpdate({
          target: [userRoles.userId, userRoles.role],
          set: {
            status: "active",
            grantedBy: params.actorUserId,
          },
        });
    } else {
      if (input.role === "admin") {
        const activeAdmins = await db
          .select({ userId: userRoles.userId })
          .from(userRoles)
          .where(and(eq(userRoles.role, "admin"), eq(userRoles.status, "active")));
        if (
          activeAdmins.length <= 1 &&
          activeAdmins.some((a) => a.userId === target.id)
        ) {
          throw new AdminUserError(
            "Cannot revoke the last active platform admin.",
            409,
          );
        }
      }
      if (input.role === "attendee") {
        throw new AdminUserError(
          "Base attendee capability cannot be revoked while account is active.",
          400,
        );
      }
      await db
        .update(userRoles)
        .set({ status: "suspended" })
        .where(
          and(eq(userRoles.userId, target.id), eq(userRoles.role, input.role)),
        );
    }

    await recordAuditLog(db, {
      actorUserId: params.actorUserId,
      action: "admin.user_role_updated",
      targetType: "user",
      targetId: target.id,
      metadata: {
        operation: input.action,
        role: input.role,
        note: input.note ?? null,
      },
    });
  }

  const updatedRoles = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(and(eq(userRoles.userId, target.id), eq(userRoles.status, "active")));

  return {
    userId: target.id,
    roles: updatedRoles.map((r) => r.role),
    isActive: nextActive,
  };
}
