import { and, desc, eq, inArray, isNull, lte, gte, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  bookings,
  events,
  notifications,
  organizers,
  type NotificationAudience,
  type NotificationType,
} from "@/db/schema";
import { dispatchBookingEmailIfConfigured } from "./email";

export type DbLike =
  | AppDatabase
  | Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export interface NotificationDto {
  id: string;
  audience: NotificationAudience;
  type: NotificationType;
  title: string;
  message: string;
  eventId: string | null;
  bookingId: string | null;
  eventTitle: string | null;
  bookingRef: string | null;
  ticketCount: number | null;
  statusLabel: string | null;
  actionUrl: string | null;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface CreateNotificationInput {
  recipientUserId: string;
  audience: NotificationAudience;
  type: NotificationType;
  title: string;
  message: string;
  eventId?: string | null;
  bookingId?: string | null;
  eventTitle?: string | null;
  bookingRef?: string | null;
  ticketCount?: number | null;
  statusLabel?: string | null;
  actionUrl?: string | null;
  dedupeKey?: string | null;
}

export async function insertNotification(
  db: DbLike,
  input: CreateNotificationInput,
): Promise<boolean> {
  const values = {
    recipientUserId: input.recipientUserId,
    audience: input.audience,
    type: input.type,
    title: input.title,
    message: input.message,
    eventId: input.eventId ?? null,
    bookingId: input.bookingId ?? null,
    eventTitle: input.eventTitle ?? null,
    bookingRef: input.bookingRef ?? null,
    ticketCount: input.ticketCount ?? null,
    statusLabel: input.statusLabel ?? null,
    actionUrl: input.actionUrl ?? null,
    dedupeKey: input.dedupeKey ?? null,
  };

  if (input.dedupeKey) {
    const inserted = await db
      .insert(notifications)
      .values(values)
      .onConflictDoNothing({
        target: [notifications.recipientUserId, notifications.dedupeKey],
      })
      .returning({ id: notifications.id });
    return inserted.length > 0;
  }

  const inserted = await db
    .insert(notifications)
    .values(values)
    .returning({ id: notifications.id });
  return inserted.length > 0;
}

const CAPACITY_MILESTONES = [50, 80, 100] as const;

export async function notifyBookingConfirmed(
  db: DbLike,
  params: {
    attendeeUserId: string;
    attendeeEmail: string;
    attendeeName: string;
    organiserUserId: string;
    eventId: string;
    eventTitle: string;
    eventSlug: string;
    bookingId: string;
    bookingRef: string;
    quantity: number;
    capacity: number | null;
    capacityReliable: boolean;
    nextRegisteredCount: number;
  },
): Promise<void> {
  // Attendee confirmation + digital ticket availability
  await insertNotification(db, {
    recipientUserId: params.attendeeUserId,
    audience: "attendee",
    type: "booking_confirmed",
    title: `Booking confirmed · ${params.eventTitle}`,
    message: `Booking ${params.bookingRef} for ${params.quantity} ${params.quantity === 1 ? "spot" : "spots"} is confirmed.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: "Confirmed",
    actionUrl: `/bookings/${params.bookingId}`,
  });

  await insertNotification(db, {
    recipientUserId: params.attendeeUserId,
    audience: "attendee",
    type: "ticket_issued",
    title: `Signature pass ready · ${params.eventTitle}`,
    message: `${params.quantity} digital ${params.quantity === 1 ? "pass is" : "passes are"} ready with QR entry in your wallet.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: "Ticket Ready",
    actionUrl: `/bookings/${params.bookingId}`,
  });

  // Organiser new booking notification
  await insertNotification(db, {
    recipientUserId: params.organiserUserId,
    audience: "organiser",
    type: "booking_confirmed",
    title: `New booking · ${params.bookingRef}`,
    message: `${params.attendeeName} booked ${params.quantity} ${params.quantity === 1 ? "ticket" : "tickets"} for ${params.eventTitle}.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: "Confirmed",
    actionUrl: `/organiser/events/${params.eventId}/checkin`,
  });

  // Capacity milestones (idempotent per milestone threshold)
  if (params.capacityReliable && params.capacity && params.capacity > 0) {
    const pct = Math.floor((params.nextRegisteredCount / params.capacity) * 100);
    for (const threshold of CAPACITY_MILESTONES) {
      if (pct >= threshold) {
        await insertNotification(db, {
          recipientUserId: params.organiserUserId,
          audience: "organiser",
          type: "capacity_milestone",
          title:
            threshold === 100
              ? `Sold out (100%) · ${params.eventTitle}`
              : `${threshold}% capacity reached · ${params.eventTitle}`,
          message: `${params.nextRegisteredCount} of ${params.capacity} spots are now booked for ${params.eventTitle}.`,
          eventId: params.eventId,
          bookingId: params.bookingId,
          eventTitle: params.eventTitle,
          bookingRef: params.bookingRef,
          ticketCount: params.nextRegisteredCount,
          statusLabel: threshold === 100 ? "Sold out" : `${threshold}% booked`,
          actionUrl: `/organiser/events/${params.eventId}/checkin`,
          dedupeKey: `milestone:${params.eventId}:${threshold}`,
        });
      }
    }
  }

  // Optional configured email notification hook (non-blocking no-op when unconfigured)
  void dispatchBookingEmailIfConfigured({
    toEmail: params.attendeeEmail,
    subject: `DESTIVA Pass Ready: ${params.eventTitle} (${params.bookingRef})`,
    text: `Your booking ${params.bookingRef} for ${params.eventTitle} (${params.quantity} ticket(s)) is confirmed. View your DESTIVA Signature Pass at /bookings/${params.bookingId}.`,
  });
}

export async function notifyBookingCancelled(
  db: DbLike,
  params: {
    attendeeUserId: string;
    organiserUserId: string;
    eventId: string;
    eventTitle: string;
    bookingId: string;
    bookingRef: string;
    quantity: number;
    refundStatusLabel?: string | null;
  },
): Promise<void> {
  await insertNotification(db, {
    recipientUserId: params.attendeeUserId,
    audience: "attendee",
    type: "booking_cancelled",
    title: `Booking cancelled · ${params.eventTitle}`,
    message: `Booking ${params.bookingRef} (${params.quantity} ${params.quantity === 1 ? "ticket" : "tickets"}) has been cancelled and its QR passes voided.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: params.refundStatusLabel ?? "Cancelled",
    actionUrl: `/bookings/${params.bookingId}`,
  });

  await insertNotification(db, {
    recipientUserId: params.organiserUserId,
    audience: "organiser",
    type: "booking_cancelled",
    title: `Booking cancelled · ${params.bookingRef}`,
    message: `Attendee cancelled ${params.quantity} ${params.quantity === 1 ? "spot" : "spots"} for ${params.eventTitle}. Capacity has been released.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: params.refundStatusLabel ?? "Cancelled",
    actionUrl: `/organiser/events/${params.eventId}/checkin`,
  });
}

export async function notifyEventScheduleOrStatusChanged(
  db: DbLike,
  params: {
    eventId: string;
    eventTitle: string;
    eventSlug: string;
    organiserOwnerUserId: string;
    changeKind: "updated" | "cancelled";
    summaryMessage: string;
  },
): Promise<void> {
  const activeBookings = await db
    .select({
      bookingId: bookings.id,
      bookingRef: bookings.bookingRef,
      userId: bookings.userId,
      quantity: bookings.quantity,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.eventId, params.eventId),
        inArray(bookings.status, ["confirmed", "pending"]),
      ),
    );

  const notifType: NotificationType =
    params.changeKind === "cancelled" ? "event_cancelled" : "event_updated";
  const statusLabel =
    params.changeKind === "cancelled" ? "Event Cancelled" : "Event Updated";

  for (const b of activeBookings) {
    await insertNotification(db, {
      recipientUserId: b.userId,
      audience: "attendee",
      type: notifType,
      title:
        params.changeKind === "cancelled"
          ? `Event cancelled · ${params.eventTitle}`
          : `Schedule/venue updated · ${params.eventTitle}`,
      message: params.summaryMessage,
      eventId: params.eventId,
      bookingId: b.bookingId,
      eventTitle: params.eventTitle,
      bookingRef: b.bookingRef,
      ticketCount: b.quantity,
      statusLabel,
      actionUrl: `/bookings/${b.bookingId}`,
    });
  }

  await insertNotification(db, {
    recipientUserId: params.organiserOwnerUserId,
    audience: "organiser",
    type: notifType,
    title:
      params.changeKind === "cancelled"
        ? `Listing cancelled · ${params.eventTitle}`
        : `Listing updated · ${params.eventTitle}`,
    message: `${params.summaryMessage} (${activeBookings.length} active booking(s) notified).`,
    eventId: params.eventId,
    eventTitle: params.eventTitle,
    ticketCount: activeBookings.reduce((sum, b) => sum + b.quantity, 0),
    statusLabel,
    actionUrl: `/events/${params.eventSlug}`,
  });
}

/**
 * Generates idempotent reminders for confirmed bookings starting within 24 hours.
 */
export async function syncUpcomingEventRemindersForUser(
  db: AppDatabase,
  userId: string,
): Promise<void> {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60_000);

  const upcoming = await db
    .select({
      bookingId: bookings.id,
      bookingRef: bookings.bookingRef,
      quantity: bookings.quantity,
      eventId: events.id,
      eventTitle: events.title,
      venueName: events.venueName,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .where(
      and(
        eq(bookings.userId, userId),
        eq(bookings.status, "confirmed"),
        gte(events.startAt, now),
        lte(events.startAt, in24h),
      ),
    );

  for (const row of upcoming) {
    await insertNotification(db, {
      recipientUserId: userId,
      audience: "attendee",
      type: "event_reminder",
      title: `Starting soon · ${row.eventTitle}`,
      message: `Your session at ${row.venueName} starts within 24 hours. Open your QR pass (${row.bookingRef}) for quick check-in.`,
      eventId: row.eventId,
      bookingId: row.bookingId,
      eventTitle: row.eventTitle,
      bookingRef: row.bookingRef,
      ticketCount: row.quantity,
      statusLabel: "Reminder",
      actionUrl: `/bookings/${row.bookingId}`,
      dedupeKey: `reminder:${row.bookingId}:24h`,
    });
  }
}

export async function listNotificationsForUser(
  db: AppDatabase,
  userId: string,
  options?: {
    audience?: "all" | NotificationAudience;
    limit?: number;
  },
): Promise<{
  notifications: NotificationDto[];
  unreadCount: number;
  organiserUnreadCount: number;
  attendeeUnreadCount: number;
  venueUnreadCount: number;
}> {
  await syncUpcomingEventRemindersForUser(db, userId);

  const audience = options?.audience ?? "all";
  const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);

  const whereClause =
    audience === "all"
      ? eq(notifications.recipientUserId, userId)
      : and(
          eq(notifications.recipientUserId, userId),
          eq(notifications.audience, audience),
        );

  const rows = await db
    .select()
    .from(notifications)
    .where(whereClause)
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  const unreadCounts = await db
    .select({
      audience: notifications.audience,
      count: sql<number>`count(*)::int`,
    })
    .from(notifications)
    .where(
      and(
        eq(notifications.recipientUserId, userId),
        eq(notifications.isRead, false),
      ),
    )
    .groupBy(notifications.audience);

  let organiserUnreadCount = 0;
  let attendeeUnreadCount = 0;
  let venueUnreadCount = 0;
  let totalUnread = 0;

  for (const item of unreadCounts) {
    totalUnread += item.count;
    if (item.audience === "organiser") organiserUnreadCount = item.count;
    if (item.audience === "attendee") attendeeUnreadCount = item.count;
    if (item.audience === "venue") venueUnreadCount = item.count;
  }

  return {
    notifications: rows.map((r) => ({
      id: r.id,
      audience: r.audience,
      type: r.type,
      title: r.title,
      message: r.message,
      eventId: r.eventId,
      bookingId: r.bookingId,
      eventTitle: r.eventTitle,
      bookingRef: r.bookingRef,
      ticketCount: r.ticketCount,
      statusLabel: r.statusLabel,
      actionUrl: r.actionUrl,
      isRead: r.isRead,
      readAt: r.readAt,
      createdAt: r.createdAt,
    })),
    unreadCount: totalUnread,
    organiserUnreadCount,
    attendeeUnreadCount,
    venueUnreadCount,
  };
}

export async function markNotificationsRead(
  db: AppDatabase,
  userId: string,
  input: {
    notificationId?: string;
    markAll?: boolean;
    audience?: NotificationAudience;
  },
): Promise<{ updatedCount: number }> {
  const now = new Date();

  if (input.notificationId) {
    const updated = await db
      .update(notifications)
      .set({ isRead: true, readAt: now })
      .where(
        and(
          eq(notifications.id, input.notificationId),
          eq(notifications.recipientUserId, userId),
          eq(notifications.isRead, false),
        ),
      )
      .returning({ id: notifications.id });
    return { updatedCount: updated.length };
  }

  if (input.markAll) {
    const cond = input.audience
      ? and(
          eq(notifications.recipientUserId, userId),
          eq(notifications.audience, input.audience),
          isNull(notifications.readAt),
        )
      : and(
          eq(notifications.recipientUserId, userId),
          isNull(notifications.readAt),
        );

    const updated = await db
      .update(notifications)
      .set({ isRead: true, readAt: now })
      .where(cond)
      .returning({ id: notifications.id });
    return { updatedCount: updated.length };
  }

  return { updatedCount: 0 };
}

export async function getOrganizerOwnerUserId(
  db: DbLike,
  organizerId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ ownerUserId: organizers.ownerUserId })
    .from(organizers)
    .where(eq(organizers.id, organizerId))
    .limit(1);
  return row?.ownerUserId ?? null;
}

export async function notifyPaymentCaptured(
  db: DbLike,
  params: {
    attendeeUserId: string;
    organiserUserId: string;
    eventId: string;
    eventTitle: string;
    bookingId: string;
    bookingRef: string;
    totalAmountInr: number;
    receiptNumber: string;
    quantity: number;
  },
): Promise<void> {
  await insertNotification(db, {
    recipientUserId: params.attendeeUserId,
    audience: "attendee",
    type: "payment_captured",
    title: `Payment received · ₹${params.totalAmountInr}`,
    message: `Sandbox payment verified for ${params.eventTitle} (${params.bookingRef}). Receipt ${params.receiptNumber} issued.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: "Paid (Sandbox)",
    actionUrl: `/bookings/${params.bookingId}`,
    dedupeKey: `payment_captured:attendee:${params.bookingId}`,
  });

  await insertNotification(db, {
    recipientUserId: params.organiserUserId,
    audience: "organiser",
    type: "payment_captured",
    title: `Paid booking settled · ${params.bookingRef}`,
    message: `Attendee payment of ₹${params.totalAmountInr} (${params.quantity} passes) verified for ${params.eventTitle}.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    ticketCount: params.quantity,
    statusLabel: `₹${params.totalAmountInr} Captured`,
    actionUrl: `/organiser`,
    dedupeKey: `payment_captured:organiser:${params.bookingId}`,
  });
}

export async function notifyPaymentFailed(
  db: DbLike,
  params: {
    attendeeUserId: string;
    eventId: string;
    eventTitle: string;
    eventSlug: string;
    bookingId: string;
    bookingRef: string;
    reason: string;
  },
): Promise<void> {
  await insertNotification(db, {
    recipientUserId: params.attendeeUserId,
    audience: "attendee",
    type: "payment_failed",
    title: `Payment unsuccessful · ${params.eventTitle}`,
    message: `${params.reason} No ticket was issued for ${params.bookingRef}. You can retry checkout while spots remain open.`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    statusLabel: "Payment Failed",
    actionUrl: `/checkout/${params.eventSlug}`,
    dedupeKey: `payment_failed:${params.bookingId}`,
  });
}

export async function notifyRefundLifecycle(
  db: DbLike,
  params: {
    stage: "requested" | "completed" | "failed" | "rejected";
    attendeeUserId: string;
    organiserUserId: string;
    eventId: string;
    eventTitle: string;
    bookingId: string;
    bookingRef: string;
    refundRef: string;
    amountInr: number;
    detail: string;
  },
): Promise<void> {
  const typeMap = {
    requested: "refund_requested",
    completed: "refund_completed",
    failed: "refund_failed",
    rejected: "refund_updated",
  } as const;

  const labelMap = {
    requested: "Refund Processing",
    completed: "Refund Completed",
    failed: "Refund Failed",
    rejected: "Refund Ineligible",
  } as const;

  const notifType = typeMap[params.stage];
  const statusLabel = labelMap[params.stage];

  await insertNotification(db, {
    recipientUserId: params.attendeeUserId,
    audience: "attendee",
    type: notifType,
    title: `${statusLabel} · ${params.refundRef}`,
    message: `₹${params.amountInr} for ${params.eventTitle} (${params.bookingRef}): ${params.detail}`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    statusLabel,
    actionUrl: `/bookings/${params.bookingId}`,
    dedupeKey: `refund:${params.refundRef}:${params.stage}:attendee`,
  });

  await insertNotification(db, {
    recipientUserId: params.organiserUserId,
    audience: "organiser",
    type: notifType,
    title: `${statusLabel} · ${params.bookingRef}`,
    message: `Refund ${params.refundRef} (₹${params.amountInr}) on ${params.eventTitle}: ${params.detail}`,
    eventId: params.eventId,
    bookingId: params.bookingId,
    eventTitle: params.eventTitle,
    bookingRef: params.bookingRef,
    statusLabel,
    actionUrl: `/organiser`,
    dedupeKey: `refund:${params.refundRef}:${params.stage}:organiser`,
  });
}
