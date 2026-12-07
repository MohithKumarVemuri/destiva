import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  bookings,
  categories,
  cities,
  events,
  localities,
  organizers,
  paymentRefunds,
  paymentTransactions,
  profiles,
  ticketCheckins,
  tickets,
  users,
  type BookingStatus,
  type PaymentRefundStatus,
  type PaymentStatus,
  type PaymentTransactionStatus,
  type TicketStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import { qualifyReferralIfEligibleInTx } from "@/server/modules/growth/referrals";
import {
  notifyBookingCancelled,
  notifyBookingConfirmed,
} from "@/server/modules/notifications/service";
import {
  evaluateRefundPolicy,
  initiateBookingRefund,
  type RefundEligibilityAssessment,
} from "@/server/modules/payments/refunds";
import {
  decryptTicketToken,
  encryptTicketToken,
  generateOpaqueTicketToken,
  generateReferenceCode,
  hashTicketToken,
  renderQrPngDataUrl,
  renderQrSvg,
} from "@/server/modules/ticketing/qr";

export class BookingError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "BOOKING_ERROR") {
    super(message);
    this.name = "BookingError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const createBookingInputSchema = z.object({
  eventId: z.string().uuid("Invalid experience identifier."),
  quantity: z.coerce.number().int().min(1).max(4).default(1),
  attendeeName: z.string().trim().min(2).max(100).optional(),
  showAvatarOnTicket: z.boolean().default(false),
  attendeeNote: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const cancelBookingInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export interface DigitalTicketDto {
  id: string;
  ticketRef: string;
  seatIndex: number;
  holderName: string;
  avatarUrl: string | null;
  status: TicketStatus;
  checkedInAt: Date | null;
  cancelledAt: Date | null;
  qrToken: string;
  qrSvg: string;
  qrPngDataUrl: string;
}

export interface BookingSummaryDto {
  id: string;
  bookingRef: string;
  receiptNumber: string | null;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  quantity: number;
  unitPriceInr: number;
  baseAmountInr: number;
  platformFeeInr: number;
  taxInr: number;
  discountInr: number;
  totalAmountInr: number;
  attendeeName: string;
  showAvatarOnTicket: boolean;
  checkoutExpiresAt: Date | null;
  confirmedAt: Date;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  canCancel: boolean;
  latestTransaction: {
    id: string;
    gatewayOrderId: string;
    gatewayPaymentId: string | null;
    status: PaymentTransactionStatus;
    mode: string;
    refundedAmountInr: number;
    paidAt: Date | null;
    failureReason: string | null;
  } | null;
  refunds: Array<{
    id: string;
    refundRef: string;
    amountInr: number;
    status: PaymentRefundStatus;
    policyTier: string;
    reason: string;
    requestedAt: Date;
    processedAt: Date | null;
  }>;
  refundEligibility: RefundEligibilityAssessment | null;
  event: {
    id: string;
    slug: string;
    title: string;
    startAt: Date;
    endAt: Date;
    timezone: string;
    venueName: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    mapUrl: string | null;
    posterUrl: string | null;
    status: string;
    categoryName: string;
    categorySlug: string;
    cityName: string;
    localityName: string | null;
    organizerName: string;
    supportContact: string | null;
  };
  tickets: DigitalTicketDto[];
}

export interface CreateBookingResult {
  bookingId: string;
  bookingRef: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  quantity: number;
  ticketRefs: string[];
}

export async function createBooking(
  db: AppDatabase,
  params: {
    userId: string;
    rawInput: unknown;
  },
): Promise<CreateBookingResult> {
  const input = createBookingInputSchema.parse(params.rawInput);
  const now = new Date();

  return db.transaction(async (tx) => {
    const [eventRow] = await tx
      .select({
        event: events,
        organizerOwnerUserId: organizers.ownerUserId,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(eq(events.id, input.eventId))
      .for("update")
      .limit(1);

    if (!eventRow) {
      throw new BookingError("Experience not found.", 404, "EVENT_NOT_FOUND");
    }

    const ev = eventRow.event;

    if (ev.isDemoContent && getServerEnv().NODE_ENV === "production") {
      throw new BookingError(
        "Sample demo listings cannot be booked in production.",
        403,
        "DEMO_LISTING_UNAVAILABLE",
      );
    }

    if (ev.status === "cancelled") {
      throw new BookingError(
        "This experience has been cancelled and cannot be booked.",
        409,
        "EVENT_CANCELLED",
      );
    }

    if (ev.status !== "published") {
      throw new BookingError(
        "This experience is not currently open for bookings.",
        409,
        "EVENT_NOT_BOOKABLE",
      );
    }

    if (ev.endAt.getTime() <= now.getTime()) {
      throw new BookingError(
        "This experience has already ended.",
        409,
        "EVENT_ENDED",
      );
    }

    if (ev.registrationOpenAt && now < ev.registrationOpenAt) {
      throw new BookingError(
        "Registration for this experience has not opened yet.",
        409,
        "REGISTRATION_NOT_OPEN",
      );
    }

    if (ev.registrationCloseAt && now > ev.registrationCloseAt) {
      throw new BookingError(
        "Registration window has closed for this experience.",
        409,
        "REGISTRATION_CLOSED",
      );
    }

    if (ev.availabilityMode === "enquiry_only" || ev.priceMode === "enquiry") {
      throw new BookingError(
        "This experience uses direct organiser enquiry rather than online ticketing.",
        400,
        "ENQUIRY_ONLY",
      );
    }

    const unitPrice = ev.priceMode === "paid" ? ev.priceAmountInr ?? 0 : 0;
    if (ev.priceMode === "paid" && unitPrice > 0) {
      throw new BookingError(
        "Paid experiences require verified online checkout before passes are issued.",
        402,
        "PAYMENT_REQUIRED",
      );
    }

    // Duplicate booking guard (active booking for same event & user)
    const [existingActive] = await tx
      .select({ id: bookings.id, bookingRef: bookings.bookingRef })
      .from(bookings)
      .where(
        and(
          eq(bookings.userId, params.userId),
          eq(bookings.eventId, ev.id),
          inArray(bookings.status, ["confirmed", "awaiting_payment", "pending"]),
        ),
      )
      .limit(1);

    if (existingActive) {
      throw new BookingError(
        `You already have an active booking (${existingActive.bookingRef}) for this experience.`,
        409,
        "DUPLICATE_BOOKING",
      );
    }

    // Atomic capacity validation & update
    if (ev.capacity !== null && ev.registeredCount + input.quantity > ev.capacity) {
      throw new BookingError(
        "Not enough spots remaining for the requested ticket quantity.",
        409,
        "CAPACITY_EXHAUSTED",
      );
    }

    const nextRegisteredCount = ev.registeredCount + input.quantity;
    const nextEventStatus =
      ev.capacity !== null &&
      ev.capacityReliable &&
      nextRegisteredCount >= ev.capacity
        ? "full"
        : ev.status;

    const capacityWhere =
      ev.capacity !== null
        ? and(
            eq(events.id, ev.id),
            eq(events.status, "published"),
            sql`${events.registeredCount} + ${input.quantity} <= ${ev.capacity}`,
          )
        : and(eq(events.id, ev.id), eq(events.status, "published"));

    const updatedEvents = await tx
      .update(events)
      .set({
        registeredCount: nextRegisteredCount,
        status: nextEventStatus,
        updatedAt: now,
      })
      .where(capacityWhere)
      .returning({ id: events.id });

    if (updatedEvents.length === 0) {
      throw new BookingError(
        "Spots filled up just now. Please refresh availability.",
        409,
        "CAPACITY_EXHAUSTED",
      );
    }

    const [userRow] = await tx
      .select({
        email: users.email,
        displayName: profiles.displayName,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, params.userId))
      .limit(1);

    const attendeeName =
      input.attendeeName ?? userRow?.displayName ?? "DESTIVA Member";
    const attendeeEmail = userRow?.email ?? "";

    const totalAmount = 0;
    const paymentStatus: PaymentStatus = "free";
    const bookingStatus: BookingStatus = "confirmed";
    const bookingRef = generateReferenceCode("BK");
    const receiptNumber = generateReferenceCode("RCT");

    const [createdBooking] = await tx
      .insert(bookings)
      .values({
        bookingRef,
        eventId: ev.id,
        userId: params.userId,
        quantity: input.quantity,
        unitPriceInr: 0,
        baseAmountInr: 0,
        platformFeeInr: 0,
        taxInr: 0,
        discountInr: 0,
        totalAmountInr: totalAmount,
        status: bookingStatus,
        paymentStatus,
        attendeeName,
        showAvatarOnTicket: input.showAvatarOnTicket,
        attendeeNote: input.attendeeNote,
        receiptNumber,
        confirmedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: bookings.id, bookingRef: bookings.bookingRef });

    if (!createdBooking) {
      throw new BookingError("Could not persist booking record.", 500);
    }

    const ticketRefs: string[] = [];
    const ticketRows = [];

    for (let i = 1; i <= input.quantity; i++) {
      const ticketRef = generateReferenceCode("TK");
      const opaqueToken = generateOpaqueTicketToken();
      ticketRefs.push(ticketRef);
      ticketRows.push({
        ticketRef,
        bookingId: createdBooking.id,
        eventId: ev.id,
        userId: params.userId,
        seatIndex: i,
        holderName: attendeeName,
        showAvatarOnTicket: input.showAvatarOnTicket,
        qrTokenHash: hashTicketToken(opaqueToken),
        qrTokenEncrypted: encryptTicketToken(opaqueToken),
        status: "issued" as const,
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx.insert(tickets).values(ticketRows);

    await notifyBookingConfirmed(tx, {
      attendeeUserId: params.userId,
      attendeeEmail,
      attendeeName,
      organiserUserId: eventRow.organizerOwnerUserId,
      eventId: ev.id,
      eventTitle: ev.title,
      eventSlug: ev.slug,
      bookingId: createdBooking.id,
      bookingRef: createdBooking.bookingRef,
      quantity: input.quantity,
      capacity: ev.capacity,
      capacityReliable: ev.capacityReliable,
      nextRegisteredCount,
    });

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.userId,
      action: "booking.confirmed",
      targetType: "booking",
      targetId: createdBooking.id,
      metadata: {
        bookingRef: createdBooking.bookingRef,
        eventId: ev.id,
        quantity: input.quantity,
      },
    });

    await trackGrowthEvent(tx, {
      eventName: "booking_confirmed",
      userId: params.userId,
      entityType: "booking",
      entityId: createdBooking.id,
      metadata: { quantity: input.quantity, paymentStatus: "free" },
    });

    await qualifyReferralIfEligibleInTx(tx, {
      referredUserId: params.userId,
      sourceBookingId: createdBooking.id,
    });

    return {
      bookingId: createdBooking.id,
      bookingRef: createdBooking.bookingRef,
      status: bookingStatus,
      paymentStatus,
      quantity: input.quantity,
      ticketRefs,
    };
  });
}

export async function cancelBooking(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    bookingId: string;
    rawInput?: unknown;
  },
): Promise<{ bookingId: string; bookingRef: string; status: BookingStatus }> {
  const input = cancelBookingInputSchema.parse(params.rawInput ?? {});
  const now = new Date();

  const [preCheck] = await db
    .select({ paymentStatus: bookings.paymentStatus })
    .from(bookings)
    .where(eq(bookings.id, params.bookingId))
    .limit(1);

  if (
    preCheck &&
    (preCheck.paymentStatus === "paid_sandbox" ||
      preCheck.paymentStatus === "partially_refunded")
  ) {
    const refundRes = await initiateBookingRefund(db, {
      actorUserId: params.actorUserId,
      isAdmin: params.isAdmin,
      rawInput: {
        bookingId: params.bookingId,
        reason: input.reason ?? "Cancelled by attendee",
      },
    });
    return {
      bookingId: refundRes.bookingId,
      bookingRef: refundRes.bookingRef,
      status: "cancelled",
    };
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        booking: bookings,
        event: events,
        organizerOwnerUserId: organizers.ownerUserId,
      })
      .from(bookings)
      .innerJoin(events, eq(bookings.eventId, events.id))
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(eq(bookings.id, params.bookingId))
      .for("update")
      .limit(1);

    if (!row) {
      throw new BookingError("Booking not found.", 404, "BOOKING_NOT_FOUND");
    }

    if (
      !params.isAdmin &&
      row.booking.userId !== params.actorUserId &&
      row.organizerOwnerUserId !== params.actorUserId
    ) {
      throw new BookingError(
        "You do not have permission to cancel this booking.",
        403,
        "FORBIDDEN",
      );
    }

    if (row.booking.status === "cancelled") {
      throw new BookingError(
        "This booking has already been cancelled.",
        409,
        "ALREADY_CANCELLED",
      );
    }

    if (row.event.endAt.getTime() <= now.getTime()) {
      throw new BookingError(
        "Cannot cancel a booking after the experience has ended.",
        409,
        "EVENT_ENDED",
      );
    }

    // Check if any ticket was already checked in
    const checkedInTickets = await tx
      .select({ id: tickets.id })
      .from(tickets)
      .where(
        and(
          eq(tickets.bookingId, row.booking.id),
          eq(tickets.status, "checked_in"),
        ),
      )
      .limit(1);

    if (checkedInTickets.length > 0 && !params.isAdmin) {
      throw new BookingError(
        "Tickets that have already checked in cannot be self-cancelled.",
        409,
        "ALREADY_CHECKED_IN",
      );
    }

    const nextPaymentStatus: PaymentStatus =
      row.booking.paymentStatus === "paid_demo"
        ? "refunded"
        : row.booking.paymentStatus;

    await tx
      .update(bookings)
      .set({
        status: "cancelled",
        paymentStatus: nextPaymentStatus,
        cancelledAt: now,
        cancellationReason: input.reason ?? "Cancelled by attendee",
        updatedAt: now,
      })
      .where(eq(bookings.id, row.booking.id));

    await tx
      .update(tickets)
      .set({
        status: "cancelled",
        cancelledAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(tickets.bookingId, row.booking.id),
          inArray(tickets.status, ["issued", "expired"]),
        ),
      );

    // Release event capacity safely
    const decrementedCount = Math.max(
      0,
      row.event.registeredCount - row.booking.quantity,
    );
    const shouldReopenEvent =
      row.event.status === "full" &&
      (row.event.capacity === null || decrementedCount < row.event.capacity);

    await tx
      .update(events)
      .set({
        registeredCount: decrementedCount,
        status: shouldReopenEvent ? "published" : row.event.status,
        updatedAt: now,
      })
      .where(eq(events.id, row.event.id));

    await notifyBookingCancelled(tx, {
      attendeeUserId: row.booking.userId,
      organiserUserId: row.organizerOwnerUserId,
      eventId: row.event.id,
      eventTitle: row.event.title,
      bookingId: row.booking.id,
      bookingRef: row.booking.bookingRef,
      quantity: row.booking.quantity,
      refundStatusLabel:
        nextPaymentStatus === "refunded"
          ? "Cancelled · Refunded"
          : "Cancelled · Pass voided",
    });

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.actorUserId,
      action: "booking.cancelled",
      targetType: "booking",
      targetId: row.booking.id,
      metadata: {
        bookingRef: row.booking.bookingRef,
        eventId: row.event.id,
      },
    });

    return {
      bookingId: row.booking.id,
      bookingRef: row.booking.bookingRef,
      status: "cancelled",
    };
  });
}

async function hydrateBookingRows(
  db: AppDatabase,
  bookingRows: Array<{
    booking: typeof bookings.$inferSelect;
    event: typeof events.$inferSelect;
    categoryName: string;
    categorySlug: string;
    cityName: string;
    localityName: string | null;
    organizerName: string;
    userAvatarUrl: string | null;
  }>,
): Promise<BookingSummaryDto[]> {
  if (bookingRows.length === 0) return [];

  const bookingIds = bookingRows.map((r) => r.booking.id);
  const [ticketRows, txRows, refundRows] = await Promise.all([
    db
      .select()
      .from(tickets)
      .where(inArray(tickets.bookingId, bookingIds))
      .orderBy(tickets.seatIndex),
    db
      .select()
      .from(paymentTransactions)
      .where(inArray(paymentTransactions.bookingId, bookingIds))
      .orderBy(desc(paymentTransactions.createdAt)),
    db
      .select()
      .from(paymentRefunds)
      .where(inArray(paymentRefunds.bookingId, bookingIds))
      .orderBy(desc(paymentRefunds.createdAt)),
  ]);

  const txByBooking = new Map<string, (typeof txRows)[number]>();
  for (const t of txRows) {
    if (!txByBooking.has(t.bookingId)) txByBooking.set(t.bookingId, t);
  }
  const refundsByBooking = new Map<string, typeof refundRows>();
  for (const r of refundRows) {
    const arr = refundsByBooking.get(r.bookingId) ?? [];
    arr.push(r);
    refundsByBooking.set(r.bookingId, arr);
  }

  const ticketsByBooking = new Map<string, DigitalTicketDto[]>();
  const nowMs = Date.now();

  for (const t of ticketRows) {
    const parent = bookingRows.find((r) => r.booking.id === t.bookingId);
    const consentAvatar =
      t.showAvatarOnTicket && parent?.userAvatarUrl
        ? parent.userAvatarUrl
        : null;

    let rawToken = "";
    let qrSvg = "";
    let qrPngDataUrl = "";
    try {
      rawToken = decryptTicketToken(t.qrTokenEncrypted);
      qrSvg = await renderQrSvg(rawToken);
      qrPngDataUrl = await renderQrPngDataUrl(rawToken);
    } catch {
      rawToken = t.ticketRef;
      qrSvg = await renderQrSvg(t.ticketRef);
      qrPngDataUrl = await renderQrPngDataUrl(t.ticketRef);
    }

    const effectiveStatus: TicketStatus =
      t.status === "issued" &&
      parent &&
      parent.event.endAt.getTime() <= nowMs
        ? "expired"
        : t.status;

    const dto: DigitalTicketDto = {
      id: t.id,
      ticketRef: t.ticketRef,
      seatIndex: t.seatIndex,
      holderName: t.holderName,
      avatarUrl: consentAvatar,
      status: effectiveStatus,
      checkedInAt: t.checkedInAt,
      cancelledAt: t.cancelledAt,
      qrToken: rawToken,
      qrSvg,
      qrPngDataUrl,
    };

    const existingList = ticketsByBooking.get(t.bookingId) ?? [];
    existingList.push(dto);
    ticketsByBooking.set(t.bookingId, existingList);
  }

  return bookingRows.map((row) => {
    const eventTickets = ticketsByBooking.get(row.booking.id) ?? [];
    const anyCheckedIn = eventTickets.some((t) => t.status === "checked_in");
    const latestTx = txByBooking.get(row.booking.id) ?? null;
    const bookingRefunds = refundsByBooking.get(row.booking.id) ?? [];
    const inFlightOrDoneInr = bookingRefunds
      .filter((r) => ["requested", "processing", "completed"].includes(r.status))
      .reduce((sum, r) => sum + r.amountInr, 0);

    const refundEligibility =
      latestTx && ["captured", "partially_refunded"].includes(latestTx.status)
        ? evaluateRefundPolicy({
            totalPaidInr: latestTx.totalAmountInr,
            alreadyRefundedOrPendingInr: inFlightOrDoneInr,
            eventStartAt: row.event.startAt,
            eventEndAt: row.event.endAt,
            hasCheckedInTicket: anyCheckedIn,
            actorKind: "attendee",
          })
        : null;

    const canCancel =
      row.booking.status === "confirmed" &&
      !anyCheckedIn &&
      row.event.endAt.getTime() > nowMs &&
      (refundEligibility === null || refundEligibility.eligible);

    return {
      id: row.booking.id,
      bookingRef: row.booking.bookingRef,
      receiptNumber: row.booking.receiptNumber ?? null,
      status: row.booking.status,
      paymentStatus: row.booking.paymentStatus,
      quantity: row.booking.quantity,
      unitPriceInr: row.booking.unitPriceInr,
      baseAmountInr:
        row.booking.baseAmountInr > 0
          ? row.booking.baseAmountInr
          : row.booking.totalAmountInr,
      platformFeeInr: row.booking.platformFeeInr,
      taxInr: row.booking.taxInr,
      discountInr: row.booking.discountInr,
      totalAmountInr: row.booking.totalAmountInr,
      attendeeName: row.booking.attendeeName,
      showAvatarOnTicket: row.booking.showAvatarOnTicket,
      checkoutExpiresAt: row.booking.checkoutExpiresAt,
      confirmedAt: row.booking.confirmedAt,
      cancelledAt: row.booking.cancelledAt,
      cancellationReason: row.booking.cancellationReason,
      canCancel,
      latestTransaction: latestTx
        ? {
            id: latestTx.id,
            gatewayOrderId: latestTx.gatewayOrderId,
            gatewayPaymentId: latestTx.gatewayPaymentId,
            status: latestTx.status,
            mode: latestTx.mode,
            refundedAmountInr: latestTx.refundedAmountInr,
            paidAt: latestTx.paidAt,
            failureReason: latestTx.failureReason,
          }
        : null,
      refunds: bookingRefunds.map((r) => ({
        id: r.id,
        refundRef: r.refundRef,
        amountInr: r.amountInr,
        status: r.status,
        policyTier: r.policyTier,
        reason: r.reason,
        requestedAt: r.requestedAt,
        processedAt: r.processedAt,
      })),
      refundEligibility,
      event: {
        id: row.event.id,
        slug: row.event.slug,
        title: row.event.title,
        startAt: row.event.startAt,
        endAt: row.event.endAt,
        timezone: row.event.timezone,
        venueName: row.event.venueName,
        address: row.event.address,
        latitude: row.event.latitude ?? null,
        longitude: row.event.longitude ?? null,
        mapUrl: row.event.mapUrl ?? null,
        posterUrl: row.event.posterUrl,
        status: row.event.status,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug,
        cityName: row.cityName,
        localityName: row.localityName,
        organizerName: row.organizerName,
        supportContact: row.event.supportContact,
      },
      tickets: eventTickets,
    };
  });
}

export async function listBookingsForUser(
  db: AppDatabase,
  userId: string,
): Promise<BookingSummaryDto[]> {
  const rows = await db
    .select({
      booking: bookings,
      event: events,
      categoryName: categories.name,
      categorySlug: categories.slug,
      cityName: cities.name,
      localityName: localities.name,
      organizerName: organizers.name,
      userAvatarUrl: profiles.avatarUrl,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .innerJoin(categories, eq(events.categoryId, categories.id))
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .leftJoin(profiles, eq(bookings.userId, profiles.userId))
    .where(eq(bookings.userId, userId))
    .orderBy(desc(bookings.createdAt));

  return hydrateBookingRows(db, rows);
}

export async function getBookingDetailForUser(
  db: AppDatabase,
  userId: string,
  bookingId: string,
): Promise<BookingSummaryDto | null> {
  const rows = await db
    .select({
      booking: bookings,
      event: events,
      categoryName: categories.name,
      categorySlug: categories.slug,
      cityName: cities.name,
      localityName: localities.name,
      organizerName: organizers.name,
      userAvatarUrl: profiles.avatarUrl,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .innerJoin(categories, eq(events.categoryId, categories.id))
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .leftJoin(profiles, eq(bookings.userId, profiles.userId))
    .where(and(eq(bookings.id, bookingId), eq(bookings.userId, userId)))
    .limit(1);

  const hydrated = await hydrateBookingRows(db, rows);
  return hydrated[0] ?? null;
}

export async function getUserActiveBookingForEvent(
  db: AppDatabase,
  userId: string | undefined,
  eventId: string,
): Promise<{
  bookingId: string;
  bookingRef: string;
  quantity: number;
  status: BookingStatus;
} | null> {
  if (!userId) return null;
  const now = new Date();
  const [row] = await db
    .select({
      bookingId: bookings.id,
      bookingRef: bookings.bookingRef,
      quantity: bookings.quantity,
      status: bookings.status,
      checkoutExpiresAt: bookings.checkoutExpiresAt,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.userId, userId),
        eq(bookings.eventId, eventId),
        inArray(bookings.status, ["confirmed", "awaiting_payment", "pending"]),
      ),
    )
    .limit(1);

  if (!row) return null;
  if (
    row.status === "awaiting_payment" &&
    row.checkoutExpiresAt &&
    row.checkoutExpiresAt.getTime() <= now.getTime()
  ) {
    return null;
  }
  return {
    bookingId: row.bookingId,
    bookingRef: row.bookingRef,
    quantity: row.quantity,
    status: row.status,
  };
}

export const checkInScanInputSchema = z
  .object({
    token: z.string().trim().min(6).max(300).optional(),
    ticketRef: z.string().trim().min(4).max(64).optional(),
    method: z.enum(["qr", "manual"]).default("qr"),
  })
  .refine((v) => Boolean(v.token || v.ticketRef), {
    message: "Provide a scanned QR token or ticket reference.",
  });

export type CheckInOutcomeCode =
  | "checked_in"
  | "already_checked_in"
  | "cancelled"
  | "expired"
  | "wrong_event"
  | "invalid";

export interface CheckInResultDto {
  ok: boolean;
  httpStatus: number;
  outcome: CheckInOutcomeCode;
  message: string;
  checkedInAt: Date | null;
  ticket: {
    id: string;
    ticketRef: string;
    seatIndex: number;
    holderName: string;
    status: TicketStatus;
    bookingRef: string;
    quantity: number;
  } | null;
  stats: {
    totalIssued: number;
    checkedInCount: number;
    remainingToCheckIn: number;
    cancelledCount: number;
    capacity: number | null;
  } | null;
}

async function computeEventCheckInStats(db: AppDatabase, eventId: string, capacity: number | null) {
  const rows = await db
    .select({
      status: tickets.status,
      count: sql<number>`count(*)::int`,
    })
    .from(tickets)
    .where(eq(tickets.eventId, eventId))
    .groupBy(tickets.status);

  let issued = 0;
  let checkedInCount = 0;
  let cancelledCount = 0;

  for (const r of rows) {
    if (r.status === "issued") issued = r.count;
    if (r.status === "checked_in") checkedInCount = r.count;
    if (r.status === "cancelled") cancelledCount = r.count;
  }

  return {
    totalIssued: issued + checkedInCount,
    checkedInCount,
    remainingToCheckIn: issued,
    cancelledCount,
    capacity,
  };
}

export async function verifyAndCheckInTicket(
  db: AppDatabase,
  params: {
    actorUserId: string;
    organizerId: string | null;
    isAdmin: boolean;
    eventId: string;
    rawInput: unknown;
  },
): Promise<CheckInResultDto> {
  const input = checkInScanInputSchema.parse(params.rawInput);
  const now = new Date();

  const [targetEvent] = await db
    .select({
      id: events.id,
      title: events.title,
      organizerId: events.organizerId,
      status: events.status,
      endAt: events.endAt,
      capacity: events.capacity,
    })
    .from(events)
    .where(eq(events.id, params.eventId))
    .limit(1);

  if (!targetEvent) {
    throw new BookingError("Event listing not found.", 404, "EVENT_NOT_FOUND");
  }

  if (!params.isAdmin && targetEvent.organizerId !== params.organizerId) {
    throw new BookingError(
      "You do not have permission to check in attendees for this event.",
      403,
      "UNAUTHORISED_ORGANISER",
    );
  }

  const lookupCondition = input.token
    ? eq(tickets.qrTokenHash, hashTicketToken(input.token))
    : eq(tickets.ticketRef, input.ticketRef!.toUpperCase());

  const [ticketRow] = await db
    .select({
      ticket: tickets,
      booking: bookings,
      ticketEventTitle: events.title,
      ticketEventStatus: events.status,
      ticketEventEndAt: events.endAt,
    })
    .from(tickets)
    .innerJoin(bookings, eq(tickets.bookingId, bookings.id))
    .innerJoin(events, eq(tickets.eventId, events.id))
    .where(lookupCondition)
    .limit(1);

  if (!ticketRow) {
    await db.insert(ticketCheckins).values({
      ticketId: null,
      eventId: targetEvent.id,
      scannedByUserId: params.actorUserId,
      method: input.method,
      outcome: "invalid",
      detail: "Unrecognised QR token or ticket reference.",
      scannedAt: now,
    });
    const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);
    return {
      ok: false,
      httpStatus: 404,
      outcome: "invalid",
      message: "Invalid ticket — no matching DESTIVA pass was found.",
      checkedInAt: null,
      ticket: null,
      stats,
    };
  }

  const { ticket, booking } = ticketRow;

  const baseTicketSummary = {
    id: ticket.id,
    ticketRef: ticket.ticketRef,
    seatIndex: ticket.seatIndex,
    holderName: ticket.holderName,
    status: ticket.status,
    bookingRef: booking.bookingRef,
    quantity: booking.quantity,
  };

  if (ticket.eventId !== targetEvent.id) {
    await db.insert(ticketCheckins).values({
      ticketId: ticket.id,
      eventId: targetEvent.id,
      scannedByUserId: params.actorUserId,
      method: input.method,
      outcome: "wrong_event",
      detail: `Ticket belongs to "${ticketRow.ticketEventTitle}"`,
      scannedAt: now,
    });
    const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);
    return {
      ok: false,
      httpStatus: 400,
      outcome: "wrong_event",
      message: `Wrong event — this pass is issued for "${ticketRow.ticketEventTitle}".`,
      checkedInAt: null,
      ticket: baseTicketSummary,
      stats,
    };
  }

  if (
    ticket.status === "cancelled" ||
    booking.status === "cancelled" ||
    targetEvent.status === "cancelled"
  ) {
    await db.insert(ticketCheckins).values({
      ticketId: ticket.id,
      eventId: targetEvent.id,
      scannedByUserId: params.actorUserId,
      method: input.method,
      outcome: "cancelled",
      detail: "Cancelled booking or cancelled event.",
      scannedAt: now,
    });
    const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);
    return {
      ok: false,
      httpStatus: 409,
      outcome: "cancelled",
      message: `Ticket ${ticket.ticketRef} was cancelled and is no longer valid for entry.`,
      checkedInAt: null,
      ticket: { ...baseTicketSummary, status: "cancelled" },
      stats,
    };
  }

  if (
    ticket.status === "expired" ||
    targetEvent.status === "completed" ||
    now.getTime() > targetEvent.endAt.getTime()
  ) {
    await db.insert(ticketCheckins).values({
      ticketId: ticket.id,
      eventId: targetEvent.id,
      scannedByUserId: params.actorUserId,
      method: input.method,
      outcome: "expired",
      detail: "Event window ended.",
      scannedAt: now,
    });
    const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);
    return {
      ok: false,
      httpStatus: 409,
      outcome: "expired",
      message: `Ticket ${ticket.ticketRef} has expired because the event window ended.`,
      checkedInAt: null,
      ticket: { ...baseTicketSummary, status: "expired" },
      stats,
    };
  }

  if (ticket.status === "checked_in" || ticket.checkedInAt !== null) {
    await db.insert(ticketCheckins).values({
      ticketId: ticket.id,
      eventId: targetEvent.id,
      scannedByUserId: params.actorUserId,
      method: input.method,
      outcome: "already_checked_in",
      detail: `Duplicate scan rejected (already checked in).`,
      scannedAt: now,
    });
    const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);
    return {
      ok: false,
      httpStatus: 409,
      outcome: "already_checked_in",
      message: `Already checked in — ${ticket.ticketRef} was scanned earlier.`,
      checkedInAt: ticket.checkedInAt,
      ticket: { ...baseTicketSummary, status: "checked_in" },
      stats,
    };
  }

  // Atomic check-in transition preventing concurrent duplicate entry
  const checkedInRows = await db.transaction(async (tx) => {
    const updated = await tx
      .update(tickets)
      .set({
        status: "checked_in",
        checkedInAt: now,
        checkedInByUserId: params.actorUserId,
        updatedAt: now,
      })
      .where(
        and(
          eq(tickets.id, ticket.id),
          eq(tickets.eventId, targetEvent.id),
          eq(tickets.status, "issued"),
          isNull(tickets.checkedInAt),
        ),
      )
      .returning({
        id: tickets.id,
        checkedInAt: tickets.checkedInAt,
      });

    if (updated.length > 0) {
      await tx.insert(ticketCheckins).values({
        ticketId: ticket.id,
        eventId: targetEvent.id,
        scannedByUserId: params.actorUserId,
        method: input.method,
        outcome: "checked_in",
        detail: `${ticket.holderName} · ${ticket.ticketRef}`,
        scannedAt: now,
      });

      await recordAuditLog(tx as unknown as AppDatabase, {
        actorUserId: params.actorUserId,
        action: "ticket.checked_in",
        targetType: "ticket",
        targetId: ticket.id,
        metadata: {
          ticketRef: ticket.ticketRef,
          bookingRef: booking.bookingRef,
          eventId: targetEvent.id,
          method: input.method,
        },
      });

      await trackGrowthEvent(tx, {
        eventName: "booking_checkin",
        userId: ticket.userId,
        entityType: "ticket",
        entityId: ticket.id,
        metadata: { eventId: targetEvent.id, bookingId: booking.id },
      });

      await qualifyReferralIfEligibleInTx(tx, {
        referredUserId: ticket.userId,
        sourceBookingId: booking.id,
      });
    }

    return updated;
  });

  if (checkedInRows.length === 0) {
    const [latest] = await db
      .select({ checkedInAt: tickets.checkedInAt })
      .from(tickets)
      .where(eq(tickets.id, ticket.id))
      .limit(1);

    await db.insert(ticketCheckins).values({
      ticketId: ticket.id,
      eventId: targetEvent.id,
      scannedByUserId: params.actorUserId,
      method: input.method,
      outcome: "already_checked_in",
      detail: "Concurrent duplicate scan rejected atomically.",
      scannedAt: now,
    });

    const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);
    return {
      ok: false,
      httpStatus: 409,
      outcome: "already_checked_in",
      message: `Already checked in — concurrent scan for ${ticket.ticketRef} was rejected.`,
      checkedInAt: latest?.checkedInAt ?? now,
      ticket: { ...baseTicketSummary, status: "checked_in" },
      stats,
    };
  }

  const stats = await computeEventCheckInStats(db, targetEvent.id, targetEvent.capacity);

  return {
    ok: true,
    httpStatus: 200,
    outcome: "checked_in",
    message: `Checked in ${ticket.holderName} (${ticket.ticketRef}).`,
    checkedInAt: checkedInRows[0]!.checkedInAt,
    ticket: { ...baseTicketSummary, status: "checked_in" },
    stats,
  };
}

export interface OrganiserCheckInDashboardDto {
  event: {
    id: string;
    slug: string;
    title: string;
    startAt: Date;
    endAt: Date;
    venueName: string;
    status: string;
    capacity: number | null;
  };
  stats: {
    totalIssued: number;
    checkedInCount: number;
    remainingToCheckIn: number;
    cancelledCount: number;
    capacity: number | null;
  };
  attendees: Array<{
    ticketId: string;
    ticketRef: string;
    seatIndex: number;
    holderName: string;
    bookingId: string;
    bookingRef: string;
    bookingStatus: BookingStatus;
    quantity: number;
    status: TicketStatus;
    checkedInAt: Date | null;
  }>;
  history: Array<{
    id: string;
    outcome: string;
    method: string;
    detail: string | null;
    scannedAt: Date;
  }>;
}

export async function getOrganizerEventCheckInDashboard(
  db: AppDatabase,
  params: {
    eventId: string;
    organizerId: string | null;
    isAdmin: boolean;
    query?: string;
  },
): Promise<OrganiserCheckInDashboardDto> {
  const [ev] = await db
    .select({
      id: events.id,
      slug: events.slug,
      title: events.title,
      startAt: events.startAt,
      endAt: events.endAt,
      venueName: events.venueName,
      status: events.status,
      capacity: events.capacity,
      organizerId: events.organizerId,
    })
    .from(events)
    .where(eq(events.id, params.eventId))
    .limit(1);

  if (!ev) {
    throw new BookingError("Event listing not found.", 404, "EVENT_NOT_FOUND");
  }

  if (!params.isAdmin && ev.organizerId !== params.organizerId) {
    throw new BookingError(
      "You do not have permission to open check-in for this event.",
      403,
      "UNAUTHORISED_ORGANISER",
    );
  }

  const stats = await computeEventCheckInStats(db, ev.id, ev.capacity);
  const searchTerm = params.query?.trim();

  const attendeeWhere = searchTerm
    ? and(
        eq(tickets.eventId, ev.id),
        or(
          sql`LOWER(${tickets.holderName}) LIKE LOWER(${`%${searchTerm}%`})`,
          sql`LOWER(${tickets.ticketRef}) LIKE LOWER(${`%${searchTerm}%`})`,
          sql`LOWER(${bookings.bookingRef}) LIKE LOWER(${`%${searchTerm}%`})`,
        ),
      )
    : eq(tickets.eventId, ev.id);

  const attendees = await db
    .select({
      ticketId: tickets.id,
      ticketRef: tickets.ticketRef,
      seatIndex: tickets.seatIndex,
      holderName: tickets.holderName,
      bookingId: bookings.id,
      bookingRef: bookings.bookingRef,
      bookingStatus: bookings.status,
      quantity: bookings.quantity,
      status: tickets.status,
      checkedInAt: tickets.checkedInAt,
    })
    .from(tickets)
    .innerJoin(bookings, eq(tickets.bookingId, bookings.id))
    .where(attendeeWhere)
    .orderBy(desc(tickets.createdAt), tickets.seatIndex)
    .limit(100);

  const history = await db
    .select({
      id: ticketCheckins.id,
      outcome: ticketCheckins.outcome,
      method: ticketCheckins.method,
      detail: ticketCheckins.detail,
      scannedAt: ticketCheckins.scannedAt,
    })
    .from(ticketCheckins)
    .where(eq(ticketCheckins.eventId, ev.id))
    .orderBy(desc(ticketCheckins.scannedAt))
    .limit(40);

  return {
    event: {
      id: ev.id,
      slug: ev.slug,
      title: ev.title,
      startAt: ev.startAt,
      endAt: ev.endAt,
      venueName: ev.venueName,
      status: ev.status,
      capacity: ev.capacity,
    },
    stats,
    attendees,
    history,
  };
}
