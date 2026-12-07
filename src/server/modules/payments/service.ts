import { createHash } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  bookings,
  events,
  organizers,
  paymentRefunds,
  paymentTransactions,
  profiles,
  tickets,
  users,
  webhookEvents,
  type BookingStatus,
  type PaymentStatus,
  type PaymentTransactionStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import { qualifyReferralIfEligibleInTx } from "@/server/modules/growth/referrals";
import {
  notifyBookingConfirmed,
  notifyPaymentCaptured,
  notifyPaymentFailed,
} from "@/server/modules/notifications/service";
import {
  expireStalePendingCheckoutsInTx,
  releaseEventCapacityInTx,
} from "@/server/modules/payments/capacity";
import {
  calculateCheckoutPricing,
  createGatewayOrder,
  getGatewayRuntimeConfig,
  PaymentError,
  signCheckoutSignature,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  type ActiveGatewayMode,
  type CheckoutPricingBreakdown,
} from "@/server/modules/payments/gateway";
import { confirmRefundOutcomeInTx } from "@/server/modules/payments/refunds";
import {
  encryptTicketToken,
  generateOpaqueTicketToken,
  generateReferenceCode,
  hashTicketToken,
} from "@/server/modules/ticketing/qr";

export const initiateCheckoutSchema = z.object({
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

export const verifyPaymentSchema = z.object({
  bookingId: z.string().uuid(),
  gatewayOrderId: z.string().trim().min(6).max(120),
  gatewayPaymentId: z.string().trim().min(6).max(120),
  signature: z.string().trim().min(16).max(256),
  methodHint: z.string().trim().max(40).optional(),
});

export const failCheckoutSchema = z.object({
  bookingId: z.string().uuid(),
  gatewayOrderId: z.string().trim().min(6).max(120).optional(),
  reason: z.string().trim().max(240).optional(),
  abandoned: z.boolean().default(false),
});

export const sandboxAuthorizeSchema = z.object({
  bookingId: z.string().uuid(),
  scenario: z.enum(["success", "failure", "abandon"]).default("success"),
  methodHint: z.enum(["upi", "card", "netbanking"]).default("upi"),
  failureReason: z.string().trim().max(240).optional(),
});

export interface CancellationPolicySummary {
  headline: string;
  customOrganizerNote: string | null;
  rules: Array<{ window: string; refundPercent: number; detail: string }>;
}

export interface InitiateCheckoutResult {
  flow: "free_confirmed" | "requires_payment";
  bookingId: string;
  bookingRef: string;
  receiptNumber: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  quantity: number;
  breakdown: CheckoutPricingBreakdown;
  ticketRefs: string[];
  cancellationPolicy: CancellationPolicySummary;
  paymentOrder: {
    transactionId: string;
    provider: string;
    mode: ActiveGatewayMode;
    keyId: string;
    gatewayOrderId: string;
    amountPaise: number;
    currency: "INR";
    expiresAt: string;
    attendeeName: string;
    attendeeEmail: string;
    eventTitle: string;
  } | null;
}

export interface VerifyPaymentResult {
  bookingId: string;
  bookingRef: string;
  receiptNumber: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  transactionStatus: PaymentTransactionStatus;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  ticketRefs: string[];
  idempotent: boolean;
}

type TxLike = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];
export function deriveCancellationPolicySummary(params: {
  priceMode: string;
  unitPriceInr: number;
  cancellationPolicy: string | null;
  startAt: Date;
}): CancellationPolicySummary {
  if (params.priceMode === "free" || params.unitPriceInr === 0) {
    return {
      headline: "Free reservation — cancel anytime before the experience ends.",
      customOrganizerNote: params.cancellationPolicy,
      rules: [
        {
          window: "Before experience ends",
          refundPercent: 100,
          detail: "No charge; instant pass cancellation restores your spot.",
        },
      ],
    };
  }

  return {
    headline: "100% refund up to 24h before start · 50% partial refund up to start time.",
    customOrganizerNote: params.cancellationPolicy,
    rules: [
      {
        window: "24+ hours before event start",
        refundPercent: 100,
        detail: "Full refund of total paid amount processed back via Razorpay Sandbox.",
      },
      {
        window: "Within 24 hours before event start",
        refundPercent: 50,
        detail: "50% partial refund eligible if no ticket has been checked in.",
      },
      {
        window: "After event start or check-in",
        refundPercent: 0,
        detail: "Non-refundable for attendee cancellations (organiser cancellations still refund 100%).",
      },
    ],
  };
}

async function generateTicketsForBookingInTx(
  tx: TxLike,
  params: {
    bookingId: string;
    eventId: string;
    userId: string;
    quantity: number;
    attendeeName: string;
    showAvatarOnTicket: boolean;
    now: Date;
  },
): Promise<string[]> {
  const ticketRefs: string[] = [];
  const rows = [];
  for (let i = 1; i <= params.quantity; i++) {
    const ticketRef = generateReferenceCode("TK");
    const opaqueToken = generateOpaqueTicketToken();
    ticketRefs.push(ticketRef);
    rows.push({
      ticketRef,
      bookingId: params.bookingId,
      eventId: params.eventId,
      userId: params.userId,
      seatIndex: i,
      holderName: params.attendeeName,
      showAvatarOnTicket: params.showAvatarOnTicket,
      qrTokenHash: hashTicketToken(opaqueToken),
      qrTokenEncrypted: encryptTicketToken(opaqueToken),
      status: "issued" as const,
      createdAt: params.now,
      updatedAt: params.now,
    });
  }
  await tx.insert(tickets).values(rows);
  return ticketRefs;
}

/**
 * Initiates booking or checkout.
 * - Free experiences confirm immediately with zero gateway calls.
 * - Paid experiences lock temporary capacity, create awaiting_payment booking + gateway order, and emit ZERO tickets until payment verifies.
 */
export async function initiateCheckout(
  db: AppDatabase,
  params: { userId: string; rawInput: unknown },
): Promise<InitiateCheckoutResult> {
  const input = initiateCheckoutSchema.parse(params.rawInput);
  const now = new Date();
  const gatewayCfg = getGatewayRuntimeConfig();

  return db.transaction(async (tx) => {
    await expireStalePendingCheckoutsInTx(tx, {
      eventId: input.eventId,
      userId: params.userId,
    });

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
      throw new PaymentError("Experience not found.", 404, "EVENT_NOT_FOUND");
    }

    const ev = eventRow.event;

    if (ev.isDemoContent && getServerEnv().NODE_ENV === "production") {
      throw new PaymentError(
        "Sample demo listings cannot be checked out in production.",
        403,
        "DEMO_LISTING_UNAVAILABLE",
      );
    }

    if (ev.status === "cancelled") {
      throw new PaymentError(
        "This experience has been cancelled and cannot be booked.",
        409,
        "EVENT_CANCELLED",
      );
    }
    if (ev.status !== "published" && ev.status !== "full") {
      throw new PaymentError(
        "This experience is not open for bookings.",
        409,
        "EVENT_NOT_BOOKABLE",
      );
    }
    if (ev.endAt.getTime() <= now.getTime()) {
      throw new PaymentError("This experience has already ended.", 409, "EVENT_ENDED");
    }
    if (ev.registrationOpenAt && now < ev.registrationOpenAt) {
      throw new PaymentError(
        "Registration has not opened yet for this experience.",
        409,
        "REGISTRATION_NOT_OPEN",
      );
    }
    if (ev.registrationCloseAt && now > ev.registrationCloseAt) {
      throw new PaymentError(
        "Registration has closed for this experience.",
        409,
        "REGISTRATION_CLOSED",
      );
    }
    if (ev.availabilityMode === "enquiry_only" || ev.priceMode === "enquiry") {
      throw new PaymentError(
        "This experience uses direct organiser enquiry rather than online checkout.",
        400,
        "ENQUIRY_ONLY",
      );
    }

    const existingRows = await tx
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.userId, params.userId),
          eq(bookings.eventId, ev.id),
          inArray(bookings.status, ["confirmed", "pending", "awaiting_payment"]),
        ),
      )
      .for("update");

    for (const existing of existingRows) {
      if (existing.status === "confirmed" || existing.status === "pending") {
        throw new PaymentError(
          `You already have an active booking (${existing.bookingRef}) for this experience.`,
          409,
          "DUPLICATE_BOOKING",
        );
      }

      // Replace previous unpaid hold cleanly so user can retry or update quantity
      await tx
        .update(bookings)
        .set({
          status: "cancelled",
          paymentStatus: "payment_failed",
          cancelledAt: now,
          cancellationReason: "Replaced by a newer checkout session",
          updatedAt: now,
        })
        .where(eq(bookings.id, existing.id));

      await tx
        .update(paymentTransactions)
        .set({
          status: "expired",
          failedAt: now,
          failureCode: "SUPERSEDED",
          failureReason: "Replaced by a fresh checkout order.",
          updatedAt: now,
        })
        .where(
          and(
            eq(paymentTransactions.bookingId, existing.id),
            inArray(paymentTransactions.status, ["created", "authorized"]),
          ),
        );

      await releaseEventCapacityInTx(tx, {
        eventId: ev.id,
        quantity: existing.quantity,
        now,
      });
    }

    // Re-read event after releasing any superseded unpaid hold
    const [freshEv] = await tx
      .select()
      .from(events)
      .where(eq(events.id, ev.id))
      .for("update")
      .limit(1);
    if (!freshEv || freshEv.status !== "published") {
      throw new PaymentError(
        "Spots filled up just now. Please refresh availability.",
        409,
        "CAPACITY_EXHAUSTED",
      );
    }

    if (
      freshEv.capacity !== null &&
      freshEv.registeredCount + input.quantity > freshEv.capacity
    ) {
      throw new PaymentError(
        "Not enough spots remaining for the requested ticket quantity.",
        409,
        "CAPACITY_EXHAUSTED",
      );
    }

    const nextRegisteredCount = freshEv.registeredCount + input.quantity;
    const nextEventStatus =
      freshEv.capacity !== null &&
      freshEv.capacityReliable &&
      nextRegisteredCount >= freshEv.capacity
        ? "full"
        : freshEv.status;

    const capacityWhere =
      freshEv.capacity !== null
        ? and(
            eq(events.id, freshEv.id),
            eq(events.status, "published"),
            sql`${events.registeredCount} + ${input.quantity} <= ${freshEv.capacity}`,
          )
        : and(eq(events.id, freshEv.id), eq(events.status, "published"));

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
      throw new PaymentError(
        "Spots filled up just now. Please refresh availability.",
        409,
        "CAPACITY_EXHAUSTED",
      );
    }

    const [userRow] = await tx
      .select({ email: users.email, displayName: profiles.displayName })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, params.userId))
      .limit(1);

    const attendeeName =
      input.attendeeName ?? userRow?.displayName ?? "DESTIVA Member";
    const attendeeEmail = userRow?.email ?? "";
    const unitPrice = freshEv.priceMode === "paid" ? freshEv.priceAmountInr ?? 0 : 0;
    const breakdown = calculateCheckoutPricing({
      unitPriceInr: unitPrice,
      quantity: input.quantity,
    });
    const bookingRef = generateReferenceCode("BK");
    const receiptNumber = generateReferenceCode("RCT");
    const policySummary = deriveCancellationPolicySummary({
      priceMode: freshEv.priceMode,
      unitPriceInr: unitPrice,
      cancellationPolicy: freshEv.cancellationPolicy,
      startAt: freshEv.startAt,
    });

    // Free booking bypasses payment gateway entirely
    if (freshEv.priceMode === "free" || breakdown.totalAmountInr === 0) {
      const [created] = await tx
        .insert(bookings)
        .values({
          bookingRef,
          eventId: freshEv.id,
          userId: params.userId,
          quantity: input.quantity,
          unitPriceInr: 0,
          baseAmountInr: 0,
          platformFeeInr: 0,
          taxInr: 0,
          discountInr: 0,
          totalAmountInr: 0,
          status: "confirmed",
          paymentStatus: "free",
          attendeeName,
          showAvatarOnTicket: input.showAvatarOnTicket,
          attendeeNote: input.attendeeNote,
          receiptNumber,
          confirmedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: bookings.id, bookingRef: bookings.bookingRef });

      if (!created) {
        throw new PaymentError("Could not persist booking record.", 500);
      }

      const ticketRefs = await generateTicketsForBookingInTx(tx, {
        bookingId: created.id,
        eventId: freshEv.id,
        userId: params.userId,
        quantity: input.quantity,
        attendeeName,
        showAvatarOnTicket: input.showAvatarOnTicket,
        now,
      });

      await notifyBookingConfirmed(tx, {
        attendeeUserId: params.userId,
        attendeeEmail,
        attendeeName,
        organiserUserId: eventRow.organizerOwnerUserId,
        eventId: freshEv.id,
        eventTitle: freshEv.title,
        eventSlug: freshEv.slug,
        bookingId: created.id,
        bookingRef: created.bookingRef,
        quantity: input.quantity,
        capacity: freshEv.capacity,
        capacityReliable: freshEv.capacityReliable,
        nextRegisteredCount,
      });

      await recordAuditLog(tx as unknown as AppDatabase, {
        actorUserId: params.userId,
        action: "booking.confirmed",
        targetType: "booking",
        targetId: created.id,
        metadata: {
          bookingRef: created.bookingRef,
          eventId: freshEv.id,
          paymentStatus: "free",
        },
      });

      await trackGrowthEvent(tx, {
        eventName: "booking_confirmed",
        userId: params.userId,
        entityType: "booking",
        entityId: created.id,
        metadata: { quantity: input.quantity, paymentStatus: "free" },
      });

      await qualifyReferralIfEligibleInTx(tx, {
        referredUserId: params.userId,
        sourceBookingId: created.id,
      });

      return {
        flow: "free_confirmed",
        bookingId: created.id,
        bookingRef: created.bookingRef,
        receiptNumber,
        status: "confirmed",
        paymentStatus: "free",
        quantity: input.quantity,
        breakdown,
        ticketRefs,
        cancellationPolicy: policySummary,
        paymentOrder: null,
      };
    }

    // Paid booking holds capacity cleanly in awaiting_payment with ZERO issued tickets
    const expiresAt = new Date(
      now.getTime() + gatewayCfg.checkoutHoldMinutes * 60_000,
    );

    const [pendingBooking] = await tx
      .insert(bookings)
      .values({
        bookingRef,
        eventId: freshEv.id,
        userId: params.userId,
        quantity: input.quantity,
        unitPriceInr: breakdown.unitPriceInr,
        baseAmountInr: breakdown.baseAmountInr,
        platformFeeInr: breakdown.platformFeeInr,
        taxInr: breakdown.taxInr,
        discountInr: breakdown.discountInr,
        totalAmountInr: breakdown.totalAmountInr,
        status: "awaiting_payment",
        paymentStatus: "pending_payment",
        attendeeName,
        showAvatarOnTicket: input.showAvatarOnTicket,
        attendeeNote: input.attendeeNote,
        receiptNumber,
        checkoutExpiresAt: expiresAt,
        confirmedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: bookings.id, bookingRef: bookings.bookingRef });

    if (!pendingBooking) {
      throw new PaymentError("Could not persist checkout reservation.", 500);
    }

    const gatewayOrder = await createGatewayOrder({
      amountPaise: breakdown.amountPaise,
      receiptNumber,
      bookingRef: pendingBooking.bookingRef,
      eventId: freshEv.id,
      userId: params.userId,
    });

    const [createdTx] = await tx
      .insert(paymentTransactions)
      .values({
        bookingId: pendingBooking.id,
        userId: params.userId,
        eventId: freshEv.id,
        organizerId: freshEv.organizerId,
        provider: "razorpay_sandbox",
        mode: gatewayOrder.mode,
        gatewayOrderId: gatewayOrder.orderId,
        receiptNumber,
        currency: "INR",
        baseAmountInr: breakdown.baseAmountInr,
        platformFeeInr: breakdown.platformFeeInr,
        taxInr: breakdown.taxInr,
        discountInr: breakdown.discountInr,
        totalAmountInr: breakdown.totalAmountInr,
        amountPaise: gatewayOrder.amountPaise,
        refundedAmountInr: 0,
        status: "created",
        expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: paymentTransactions.id });

    if (!createdTx) {
      throw new PaymentError("Could not persist payment order.", 500);
    }

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.userId,
      action: "checkout.initiated",
      targetType: "payment_transaction",
      targetId: createdTx.id,
      metadata: {
        bookingId: pendingBooking.id,
        bookingRef: pendingBooking.bookingRef,
        gatewayOrderId: gatewayOrder.orderId,
        totalAmountInr: breakdown.totalAmountInr,
        mode: gatewayOrder.mode,
      },
    });

    return {
      flow: "requires_payment",
      bookingId: pendingBooking.id,
      bookingRef: pendingBooking.bookingRef,
      receiptNumber,
      status: "awaiting_payment",
      paymentStatus: "pending_payment",
      quantity: input.quantity,
      breakdown,
      ticketRefs: [],
      cancellationPolicy: policySummary,
      paymentOrder: {
        transactionId: createdTx.id,
        provider: "razorpay_sandbox",
        mode: gatewayOrder.mode,
        keyId: gatewayOrder.keyId,
        gatewayOrderId: gatewayOrder.orderId,
        amountPaise: gatewayOrder.amountPaise,
        currency: "INR",
        expiresAt: expiresAt.toISOString(),
        attendeeName,
        attendeeEmail,
        eventTitle: freshEv.title,
      },
    };
  });
}

async function finalizePaidBookingInTx(
  tx: TxLike,
  params: {
    txRow: typeof paymentTransactions.$inferSelect;
    bookingRow: typeof bookings.$inferSelect;
    eventRow: typeof events.$inferSelect;
    organizerOwnerUserId: string;
    gatewayPaymentId: string;
    verifiedVia: string;
    methodHint?: string | null;
    signatureVerified: boolean;
    now: Date;
  },
): Promise<VerifyPaymentResult> {
  const { txRow, bookingRow, eventRow, now } = params;

  // Idempotent replay protection: if already captured & confirmed, return existing ticket refs cleanly
  if (txRow.status === "captured" && bookingRow.status === "confirmed") {
    const existingTickets = await tx
      .select({ ticketRef: tickets.ticketRef })
      .from(tickets)
      .where(eq(tickets.bookingId, bookingRow.id));

    return {
      bookingId: bookingRow.id,
      bookingRef: bookingRow.bookingRef,
      receiptNumber: bookingRow.receiptNumber ?? txRow.receiptNumber,
      status: bookingRow.status,
      paymentStatus: bookingRow.paymentStatus,
      transactionStatus: txRow.status,
      gatewayOrderId: txRow.gatewayOrderId,
      gatewayPaymentId: txRow.gatewayPaymentId ?? params.gatewayPaymentId,
      ticketRefs: existingTickets.map((t) => t.ticketRef),
      idempotent: true,
    };
  }

  // Handle late payment after timeout/failure
  if (bookingRow.status !== "awaiting_payment") {
    if (
      bookingRow.status === "failed" ||
      (bookingRow.status === "cancelled" &&
        txRow.status === "expired" &&
        eventRow.endAt.getTime() > now.getTime())
    ) {
      const canReclaim =
        eventRow.status === "published" &&
        (eventRow.capacity === null ||
          eventRow.registeredCount + bookingRow.quantity <= eventRow.capacity);

      if (!canReclaim) {
        await tx
          .update(paymentTransactions)
          .set({
            status: "captured",
            gatewayPaymentId: params.gatewayPaymentId,
            signatureVerified: params.signatureVerified,
            verifiedVia: params.verifiedVia,
            methodHint: params.methodHint ?? txRow.methodHint,
            paidAt: now,
            failureCode: "LATE_CAPTURE_NO_CAPACITY",
            failureReason:
              "Payment arrived after checkout expired and seats are now full; eligible for manual refund.",
            updatedAt: now,
          })
          .where(eq(paymentTransactions.id, txRow.id));

        await recordAuditLog(tx as unknown as AppDatabase, {
          actorUserId: bookingRow.userId,
          action: "payment.late_capture_capacity_exhausted",
          targetType: "payment_transaction",
          targetId: txRow.id,
          metadata: {
            bookingId: bookingRow.id,
            gatewayPaymentId: params.gatewayPaymentId,
          },
        });

        throw new PaymentError(
          "Payment arrived after checkout expired and no spots remain. Admin/support will refund this capture.",
          409,
          "LATE_CAPTURE_NO_CAPACITY",
        );
      }

      const nextReg = eventRow.registeredCount + bookingRow.quantity;
      await tx
        .update(events)
        .set({
          registeredCount: nextReg,
          status:
            eventRow.capacity !== null &&
            eventRow.capacityReliable &&
            nextReg >= eventRow.capacity
              ? "full"
              : eventRow.status,
          updatedAt: now,
        })
        .where(eq(events.id, eventRow.id));
    } else {
      throw new PaymentError(
        `Cannot confirm payment for booking in status "${bookingRow.status}".`,
        409,
        "INVALID_BOOKING_STATE",
      );
    }
  }

  await tx
    .update(paymentTransactions)
    .set({
      status: "captured",
      gatewayPaymentId: params.gatewayPaymentId,
      signatureVerified: params.signatureVerified,
      verifiedVia: params.verifiedVia,
      methodHint: params.methodHint ?? txRow.methodHint,
      paidAt: now,
      updatedAt: now,
    })
    .where(eq(paymentTransactions.id, txRow.id));

  await tx
    .update(bookings)
    .set({
      status: "confirmed",
      paymentStatus: "paid_sandbox",
      cancelledAt: null,
      cancellationReason: null,
      checkoutExpiresAt: null,
      confirmedAt: now,
      updatedAt: now,
    })
    .where(eq(bookings.id, bookingRow.id));

  const existingTickets = await tx
    .select({ ticketRef: tickets.ticketRef })
    .from(tickets)
    .where(eq(tickets.bookingId, bookingRow.id));

  const ticketRefs =
    existingTickets.length > 0
      ? existingTickets.map((t) => t.ticketRef)
      : await generateTicketsForBookingInTx(tx, {
          bookingId: bookingRow.id,
          eventId: eventRow.id,
          userId: bookingRow.userId,
          quantity: bookingRow.quantity,
          attendeeName: bookingRow.attendeeName,
          showAvatarOnTicket: bookingRow.showAvatarOnTicket,
          now,
        });

  const [userRow] = await tx
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, bookingRow.userId))
    .limit(1);

  await notifyBookingConfirmed(tx, {
    attendeeUserId: bookingRow.userId,
    attendeeEmail: userRow?.email ?? "",
    attendeeName: bookingRow.attendeeName,
    organiserUserId: params.organizerOwnerUserId,
    eventId: eventRow.id,
    eventTitle: eventRow.title,
    eventSlug: eventRow.slug,
    bookingId: bookingRow.id,
    bookingRef: bookingRow.bookingRef,
    quantity: bookingRow.quantity,
    capacity: eventRow.capacity,
    capacityReliable: eventRow.capacityReliable,
    nextRegisteredCount: eventRow.registeredCount,
  });

  await notifyPaymentCaptured(tx, {
    attendeeUserId: bookingRow.userId,
    organiserUserId: params.organizerOwnerUserId,
    eventId: eventRow.id,
    eventTitle: eventRow.title,
    bookingId: bookingRow.id,
    bookingRef: bookingRow.bookingRef,
    totalAmountInr: txRow.totalAmountInr,
    receiptNumber: bookingRow.receiptNumber ?? txRow.receiptNumber,
    quantity: bookingRow.quantity,
  });

  await recordAuditLog(tx as unknown as AppDatabase, {
    actorUserId: bookingRow.userId,
    action: "payment.captured",
    targetType: "payment_transaction",
    targetId: txRow.id,
    metadata: {
      bookingId: bookingRow.id,
      bookingRef: bookingRow.bookingRef,
      gatewayOrderId: txRow.gatewayOrderId,
      gatewayPaymentId: params.gatewayPaymentId,
      totalAmountInr: txRow.totalAmountInr,
      verifiedVia: params.verifiedVia,
    },
  });

  await trackGrowthEvent(tx, {
    eventName: "booking_confirmed",
    userId: bookingRow.userId,
    entityType: "booking",
    entityId: bookingRow.id,
    metadata: {
      quantity: bookingRow.quantity,
      paymentStatus: "paid_sandbox",
      totalAmountInr: txRow.totalAmountInr,
    },
  });

  await qualifyReferralIfEligibleInTx(tx, {
    referredUserId: bookingRow.userId,
    sourceBookingId: bookingRow.id,
  });

  return {
    bookingId: bookingRow.id,
    bookingRef: bookingRow.bookingRef,
    receiptNumber: bookingRow.receiptNumber ?? txRow.receiptNumber,
    status: "confirmed",
    paymentStatus: "paid_sandbox",
    transactionStatus: "captured",
    gatewayOrderId: txRow.gatewayOrderId,
    gatewayPaymentId: params.gatewayPaymentId,
    ticketRefs,
    idempotent: false,
  };
}

/**
 * Verifies Razorpay Checkout signature cryptographically (HMAC-SHA256) and confirms booking atomically.
 */
export async function verifyCheckoutPayment(
  db: AppDatabase,
  params: { actorUserId: string; rawInput: unknown },
): Promise<VerifyPaymentResult> {
  const input = verifyPaymentSchema.parse(params.rawInput);
  const now = new Date();

  const signatureOk = verifyCheckoutSignature({
    orderId: input.gatewayOrderId,
    paymentId: input.gatewayPaymentId,
    signature: input.signature,
  });

  if (!signatureOk) {
    await recordAuditLog(db, {
      actorUserId: params.actorUserId,
      action: "payment.signature_rejected",
      targetType: "booking",
      targetId: input.bookingId,
      metadata: {
        gatewayOrderId: input.gatewayOrderId,
        gatewayPaymentId: input.gatewayPaymentId,
      },
    });
    throw new PaymentError(
      "Payment signature verification failed. Ticket issuance blocked.",
      400,
      "INVALID_PAYMENT_SIGNATURE",
    );
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        txRow: paymentTransactions,
        bookingRow: bookings,
        eventRow: events,
        organizerOwnerUserId: organizers.ownerUserId,
      })
      .from(paymentTransactions)
      .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
      .innerJoin(events, eq(bookings.eventId, events.id))
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(
        and(
          eq(paymentTransactions.bookingId, input.bookingId),
          eq(paymentTransactions.gatewayOrderId, input.gatewayOrderId),
        ),
      )
      .for("update")
      .limit(1);

    if (!row) {
      throw new PaymentError(
        "Matching checkout order was not found.",
        404,
        "ORDER_NOT_FOUND",
      );
    }

    if (row.bookingRow.userId !== params.actorUserId) {
      throw new PaymentError(
        "You are not authorised to verify this checkout session.",
        403,
        "FORBIDDEN",
      );
    }

    return finalizePaidBookingInTx(tx, {
      txRow: row.txRow,
      bookingRow: row.bookingRow,
      eventRow: row.eventRow,
      organizerOwnerUserId: row.organizerOwnerUserId,
      gatewayPaymentId: input.gatewayPaymentId,
      verifiedVia: "checkout_signature",
      methodHint: input.methodHint ?? "sandbox",
      signatureVerified: true,
      now,
    });
  });
}

async function markCheckoutFailedInTx(
  tx: TxLike,
  params: {
    txRow: typeof paymentTransactions.$inferSelect;
    bookingRow: typeof bookings.$inferSelect;
    eventRow: typeof events.$inferSelect;
    reason: string;
    abandoned?: boolean;
    gatewayPaymentId?: string;
    failureCode?: string;
    now: Date;
  },
): Promise<{ bookingId: string; bookingRef: string; status: BookingStatus }> {
  const { txRow, bookingRow, eventRow, now } = params;

  if (bookingRow.status === "confirmed" || txRow.status === "captured") {
    throw new PaymentError(
      "Cannot fail a booking whose payment is already captured.",
      409,
      "ALREADY_CAPTURED",
    );
  }

  if (bookingRow.status === "failed" || txRow.status === "failed") {
    return {
      bookingId: bookingRow.id,
      bookingRef: bookingRow.bookingRef,
      status: bookingRow.status,
    };
  }

  const nextStatus: BookingStatus = params.abandoned ? "cancelled" : "failed";

  await tx
    .update(paymentTransactions)
    .set({
      status: params.abandoned ? "expired" : "failed",
      gatewayPaymentId: params.gatewayPaymentId ?? txRow.gatewayPaymentId,
      failureCode: params.failureCode ?? (params.abandoned ? "ABANDONED" : "PAYMENT_FAILED"),
      failureReason: params.reason,
      failedAt: now,
      updatedAt: now,
    })
    .where(eq(paymentTransactions.id, txRow.id));

  await tx
    .update(bookings)
    .set({
      status: nextStatus,
      paymentStatus: "payment_failed",
      cancelledAt: now,
      cancellationReason: params.reason,
      checkoutExpiresAt: null,
      updatedAt: now,
    })
    .where(eq(bookings.id, bookingRow.id));

  if (bookingRow.status === "awaiting_payment") {
    await releaseEventCapacityInTx(tx, {
      eventId: eventRow.id,
      quantity: bookingRow.quantity,
      now,
    });
  }

  await notifyPaymentFailed(tx, {
    attendeeUserId: bookingRow.userId,
    eventId: eventRow.id,
    eventTitle: eventRow.title,
    eventSlug: eventRow.slug,
    bookingId: bookingRow.id,
    bookingRef: bookingRow.bookingRef,
    reason: params.reason,
  });

  await recordAuditLog(tx as unknown as AppDatabase, {
    actorUserId: bookingRow.userId,
    action: params.abandoned ? "checkout.abandoned" : "payment.failed",
    targetType: "payment_transaction",
    targetId: txRow.id,
    metadata: {
      bookingId: bookingRow.id,
      bookingRef: bookingRow.bookingRef,
      reason: params.reason,
    },
  });

  return {
    bookingId: bookingRow.id,
    bookingRef: bookingRow.bookingRef,
    status: nextStatus,
  };
}

export async function failOrAbandonCheckout(
  db: AppDatabase,
  params: { actorUserId: string; rawInput: unknown },
): Promise<{ bookingId: string; bookingRef: string; status: BookingStatus }> {
  const input = failCheckoutSchema.parse(params.rawInput);
  const now = new Date();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        txRow: paymentTransactions,
        bookingRow: bookings,
        eventRow: events,
      })
      .from(paymentTransactions)
      .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
      .innerJoin(events, eq(bookings.eventId, events.id))
      .where(
        input.gatewayOrderId
          ? and(
              eq(paymentTransactions.bookingId, input.bookingId),
              eq(paymentTransactions.gatewayOrderId, input.gatewayOrderId),
            )
          : eq(paymentTransactions.bookingId, input.bookingId),
      )
      .orderBy(desc(paymentTransactions.createdAt))
      .for("update")
      .limit(1);

    if (!row) {
      throw new PaymentError("Checkout order not found.", 404, "ORDER_NOT_FOUND");
    }

    if (row.bookingRow.userId !== params.actorUserId) {
      throw new PaymentError(
        "You do not have permission to update this checkout session.",
        403,
        "FORBIDDEN",
      );
    }

    return markCheckoutFailedInTx(tx, {
      txRow: row.txRow,
      bookingRow: row.bookingRow,
      eventRow: row.eventRow,
      reason:
        input.reason ??
        (input.abandoned
          ? "Checkout cancelled before payment completion."
          : "Sandbox payment declined."),
      abandoned: input.abandoned,
      now,
    });
  });
}

/**
 * Interactive local sandbox authorization path.
 * Strictly disabled in razorpay_test or live modes; exercises the exact HMAC-SHA256 verification path.
 */
export async function authorizeSandboxPaymentForBooking(
  db: AppDatabase,
  params: { actorUserId: string; rawInput: unknown },
): Promise<
  | { outcome: "captured"; verification: VerifyPaymentResult }
  | { outcome: "failed" | "abandoned"; bookingId: string; bookingRef: string; status: BookingStatus }
> {
  const env = getServerEnv();
  const cfg = getGatewayRuntimeConfig();
  if (env.NODE_ENV === "production" || cfg.mode !== "sandbox") {
    throw new PaymentError(
      "Simulated sandbox payments are disabled in production and Razorpay Test API modes.",
      403,
      "SANDBOX_SIMULATOR_DISABLED",
    );
  }

  const input = sandboxAuthorizeSchema.parse(params.rawInput);
  const [txRow] = await db
    .select({
      txRow: paymentTransactions,
      bookingUserId: bookings.userId,
    })
    .from(paymentTransactions)
    .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
    .where(eq(paymentTransactions.bookingId, input.bookingId))
    .orderBy(desc(paymentTransactions.createdAt))
    .limit(1);

  if (!txRow) {
    throw new PaymentError("Checkout order not found.", 404, "ORDER_NOT_FOUND");
  }
  if (txRow.bookingUserId !== params.actorUserId) {
    throw new PaymentError("Forbidden.", 403, "FORBIDDEN");
  }

  if (input.scenario === "success") {
    const simulatedPaymentId = `pay_sbx_${generateReferenceCode("RZP").replace(/[^A-Z0-9]/gi, "").slice(0, 12)}`;
    const signature = signCheckoutSignature(
      txRow.txRow.gatewayOrderId,
      simulatedPaymentId,
    );
    const verification = await verifyCheckoutPayment(db, {
      actorUserId: params.actorUserId,
      rawInput: {
        bookingId: input.bookingId,
        gatewayOrderId: txRow.txRow.gatewayOrderId,
        gatewayPaymentId: simulatedPaymentId,
        signature,
        methodHint: input.methodHint,
      },
    });
    return { outcome: "captured", verification };
  }

  const failed = await failOrAbandonCheckout(db, {
    actorUserId: params.actorUserId,
    rawInput: {
      bookingId: input.bookingId,
      gatewayOrderId: txRow.txRow.gatewayOrderId,
      abandoned: input.scenario === "abandon",
      reason:
        input.failureReason ??
        (input.scenario === "abandon"
          ? "Attendee dismissed sandbox checkout modal."
          : "Simulated UPI/card authorization decline."),
    },
  });

  return {
    outcome: input.scenario === "abandon" ? "abandoned" : "failed",
    ...failed,
  };
}

interface ParsedRazorpayWebhook {
  event?: string;
  id?: string;
  created_at?: number;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        method?: string;
        error_code?: string;
        error_description?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        amount?: number;
        status?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

/**
 * Verifies raw Razorpay webhook HMAC-SHA256 signature and processes events idempotently.
 */
export async function processRazorpayWebhook(
  db: AppDatabase,
  params: {
    rawBody: string;
    signatureHeader: string | null;
    gatewayEventIdHeader?: string | null;
  },
): Promise<{
  ok: boolean;
  processingStatus: "processed" | "ignored_duplicate" | "rejected_signature";
  eventType: string;
  gatewayEventId: string;
}> {
  const now = new Date();
  const payloadHash = createHash("sha256").update(params.rawBody, "utf8").digest("hex");

  let parsed: ParsedRazorpayWebhook;
  try {
    parsed = JSON.parse(params.rawBody) as ParsedRazorpayWebhook;
  } catch {
    throw new PaymentError("Invalid webhook JSON payload.", 400, "INVALID_WEBHOOK_JSON");
  }

  const eventType = parsed.event || "unknown";
  const paymentEntity = parsed.payload?.payment?.entity;
  const orderEntity = parsed.payload?.order?.entity;
  const refundEntity = parsed.payload?.refund?.entity;

  const relatedOrderId = paymentEntity?.order_id ?? orderEntity?.id ?? null;
  const relatedPaymentId =
    paymentEntity?.id ?? refundEntity?.payment_id ?? null;
  const relatedRefundId = refundEntity?.id ?? null;

  const gatewayEventId =
    params.gatewayEventIdHeader?.trim() ||
    parsed.id?.trim() ||
    `${eventType}:${relatedRefundId ?? relatedPaymentId ?? relatedOrderId ?? payloadHash.slice(0, 16)}`;

  const sigValid = verifyWebhookSignature({
    rawBody: params.rawBody,
    signatureHeader: params.signatureHeader,
  });

  if (!sigValid) {
    await db
      .insert(webhookEvents)
      .values({
        provider: "razorpay",
        gatewayEventId: `rej_${gatewayEventId}_${payloadHash.slice(0, 8)}`,
        eventType,
        signatureValid: false,
        payloadHash,
        relatedOrderId,
        relatedPaymentId,
        relatedRefundId,
        processingStatus: "rejected_signature",
        errorMessage: "X-Razorpay-Signature verification failed.",
        payloadJson: params.rawBody.slice(0, 8000),
        receivedAt: now,
        processedAt: now,
      })
      .onConflictDoNothing({ target: webhookEvents.gatewayEventId });

    await recordAuditLog(db, {
      actorUserId: null,
      action: "webhook.signature_rejected",
      targetType: "webhook_event",
      metadata: { eventType, gatewayEventId, relatedOrderId },
    });

    throw new PaymentError(
      "Webhook signature verification failed.",
      401,
      "INVALID_WEBHOOK_SIGNATURE",
    );
  }

  return db.transaction(async (tx) => {
    const [existingEvent] = await tx
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.gatewayEventId, gatewayEventId))
      .for("update")
      .limit(1);

    if (existingEvent && existingEvent.processingStatus === "processed") {
      return {
        ok: true,
        processingStatus: "ignored_duplicate",
        eventType,
        gatewayEventId,
      };
    }

    if (eventType === "order.paid" || eventType === "payment.captured") {
      if (!relatedOrderId && !relatedPaymentId) {
        throw new PaymentError(
          "Webhook payment capture missing order_id and payment_id.",
          400,
          "MISSING_ORDER_REF",
        );
      }
      const [row] = await tx
        .select({
          txRow: paymentTransactions,
          bookingRow: bookings,
          eventRow: events,
          organizerOwnerUserId: organizers.ownerUserId,
        })
        .from(paymentTransactions)
        .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
        .innerJoin(events, eq(bookings.eventId, events.id))
        .innerJoin(organizers, eq(events.organizerId, organizers.id))
        .where(
          relatedOrderId
            ? eq(paymentTransactions.gatewayOrderId, relatedOrderId)
            : eq(paymentTransactions.gatewayPaymentId, relatedPaymentId!),
        )
        .for("update")
        .limit(1);

      if (row) {
        await finalizePaidBookingInTx(tx, {
          txRow: row.txRow,
          bookingRow: row.bookingRow,
          eventRow: row.eventRow,
          organizerOwnerUserId: row.organizerOwnerUserId,
          gatewayPaymentId:
            relatedPaymentId ??
            row.txRow.gatewayPaymentId ??
            `pay_wh_${gatewayEventId.slice(0, 10)}`,
          verifiedVia: "webhook",
          methodHint: paymentEntity?.method ?? row.txRow.methodHint,
          signatureVerified: true,
          now,
        });
      }
    } else if (eventType === "payment.failed" && relatedOrderId) {
      const [row] = await tx
        .select({
          txRow: paymentTransactions,
          bookingRow: bookings,
          eventRow: events,
        })
        .from(paymentTransactions)
        .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
        .innerJoin(events, eq(bookings.eventId, events.id))
        .where(eq(paymentTransactions.gatewayOrderId, relatedOrderId))
        .for("update")
        .limit(1);

      if (row && row.txRow.status !== "captured" && row.bookingRow.status !== "confirmed") {
        await markCheckoutFailedInTx(tx, {
          txRow: row.txRow,
          bookingRow: row.bookingRow,
          eventRow: row.eventRow,
          reason:
            paymentEntity?.error_description ||
            "Gateway reported payment failure.",
          gatewayPaymentId: relatedPaymentId ?? undefined,
          failureCode: paymentEntity?.error_code ?? "GATEWAY_PAYMENT_FAILED",
          now,
        });
      }
    } else if (eventType === "refund.created" && relatedRefundId) {
      await tx
        .update(paymentRefunds)
        .set({ status: "processing", updatedAt: now })
        .where(
          and(
            eq(paymentRefunds.gatewayRefundId, relatedRefundId),
            eq(paymentRefunds.status, "requested"),
          ),
        );
    } else if (eventType === "refund.processed" && relatedRefundId) {
      await confirmRefundOutcomeInTx(tx, {
        gatewayRefundId: relatedRefundId,
        outcome: "completed",
        source: "webhook",
        now,
      });
    } else if (eventType === "refund.failed" && relatedRefundId) {
      await confirmRefundOutcomeInTx(tx, {
        gatewayRefundId: relatedRefundId,
        outcome: "failed",
        failureReason: "Gateway webhook reported refund failure.",
        source: "webhook",
        now,
      });
    }

    await tx
      .insert(webhookEvents)
      .values({
        provider: "razorpay",
        gatewayEventId,
        eventType,
        signatureValid: true,
        payloadHash,
        relatedOrderId,
        relatedPaymentId,
        relatedRefundId,
        processingStatus: "processed",
        payloadJson: params.rawBody.slice(0, 8000),
        receivedAt: now,
        processedAt: now,
      })
      .onConflictDoUpdate({
        target: webhookEvents.gatewayEventId,
        set: {
          processingStatus: "processed",
          processedAt: now,
        },
      });

    return {
      ok: true,
      processingStatus: "processed",
      eventType,
      gatewayEventId,
    };
  });
}
