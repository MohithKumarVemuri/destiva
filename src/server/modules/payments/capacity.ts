import { and, eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { bookings, events, paymentTransactions } from "@/db/schema";

export type PaymentTxLike = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

/**
 * Safely decrements event registered_count and reopens capacity if the listing was full.
 */
export async function releaseEventCapacityInTx(
  tx: PaymentTxLike,
  params: { eventId: string; quantity: number; now?: Date },
): Promise<void> {
  const now = params.now ?? new Date();
  const [ev] = await tx
    .select()
    .from(events)
    .where(eq(events.id, params.eventId))
    .for("update")
    .limit(1);
  if (!ev) return;

  const decremented = Math.max(0, ev.registeredCount - params.quantity);
  const reopen =
    ev.status === "full" && (ev.capacity === null || decremented < ev.capacity);

  await tx
    .update(events)
    .set({
      registeredCount: decremented,
      status: reopen ? "published" : ev.status,
      updatedAt: now,
    })
    .where(eq(events.id, ev.id));
}

/**
 * Releases stale unpaid awaiting_payment holds whose checkout window expired so capacity returns to live inventory.
 */
export async function expireStalePendingCheckoutsInTx(
  tx: PaymentTxLike,
  filter?: { eventId?: string; userId?: string },
): Promise<number> {
  const now = new Date();
  const staleAll = await tx
    .select()
    .from(bookings)
    .where(
      filter?.eventId
        ? and(
            eq(bookings.status, "awaiting_payment"),
            eq(bookings.eventId, filter.eventId),
          )
        : eq(bookings.status, "awaiting_payment"),
    )
    .for("update");

  let expiredCount = 0;
  for (const stale of staleAll) {
    if (filter?.userId && stale.userId !== filter.userId) continue;
    if (!stale.checkoutExpiresAt || stale.checkoutExpiresAt.getTime() >= now.getTime()) {
      continue;
    }

    await tx
      .update(bookings)
      .set({
        status: "cancelled",
        paymentStatus: "payment_failed",
        cancelledAt: now,
        cancellationReason: "Checkout window expired before payment completion",
        updatedAt: now,
      })
      .where(eq(bookings.id, stale.id));

    await tx
      .update(paymentTransactions)
      .set({
        status: "expired",
        failedAt: now,
        failureCode: "CHECKOUT_EXPIRED",
        failureReason: "Checkout window expired before gateway verification.",
        updatedAt: now,
      })
      .where(
        and(
          eq(paymentTransactions.bookingId, stale.id),
          inArray(paymentTransactions.status, ["created", "authorized"]),
        ),
      );

    await releaseEventCapacityInTx(tx, {
      eventId: stale.eventId,
      quantity: stale.quantity,
      now,
    });
    expiredCount += 1;
  }

  return expiredCount;
}
