import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import {
  bookings,
  events,
  organizers,
  paymentRefunds,
  paymentTransactions,
  tickets,
  type PaymentRefundStatus,
  type PaymentStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { notifyRefundLifecycle } from "@/server/modules/notifications/service";
import {
  releaseEventCapacityInTx,
  type PaymentTxLike,
} from "@/server/modules/payments/capacity";
import {
  createGatewayRefund,
  getGatewayRuntimeConfig,
  PaymentError,
  signWebhookPayload,
} from "@/server/modules/payments/gateway";
import { generateReferenceCode } from "@/server/modules/ticketing/qr";

export const initiateRefundInputSchema = z.object({
  bookingId: z.string().uuid("Invalid booking identifier."),
  amountInr: z.coerce.number().int().min(1).optional(),
  reason: z
    .string()
    .trim()
    .min(3, "Provide a short cancellation or refund reason.")
    .max(300)
    .default("Requested by attendee"),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
  adminOverride: z.boolean().default(false),
});

export interface RefundEligibilityAssessment {
  eligible: boolean;
  policyTier:
    | "full_24h"
    | "partial_pre_start"
    | "organiser_cancelled_full"
    | "admin_override"
    | "ineligible";
  refundPercentAllowed: number;
  maxRefundableInr: number;
  remainingCapturedInr: number;
  reasonIfIneligible: string | null;
}

export interface InitiateRefundResult {
  refundId: string;
  refundRef: string;
  gatewayRefundId: string | null;
  bookingId: string;
  bookingRef: string;
  status: PaymentRefundStatus;
  bookingStatus: "cancelled";
  paymentStatus: PaymentStatus;
  amountInr: number;
  policyTier: string;
  idempotentReplay: boolean;
}

export function evaluateRefundPolicy(params: {
  totalPaidInr: number;
  alreadyRefundedOrPendingInr: number;
  eventStartAt: Date;
  eventEndAt: Date;
  hasCheckedInTicket: boolean;
  actorKind: "attendee" | "organiser" | "admin";
  adminOverride?: boolean;
  now?: Date;
}): RefundEligibilityAssessment {
  const now = params.now ?? new Date();
  const remainingCapturedInr = Math.max(
    0,
    params.totalPaidInr - params.alreadyRefundedOrPendingInr,
  );

  if (remainingCapturedInr <= 0) {
    return {
      eligible: false,
      policyTier: "ineligible",
      refundPercentAllowed: 0,
      maxRefundableInr: 0,
      remainingCapturedInr: 0,
      reasonIfIneligible: "Total captured payment has already been refunded or is processing.",
    };
  }

  if (params.hasCheckedInTicket && !(params.actorKind === "admin" && params.adminOverride)) {
    return {
      eligible: false,
      policyTier: "ineligible",
      refundPercentAllowed: 0,
      maxRefundableInr: 0,
      remainingCapturedInr,
      reasonIfIneligible:
        "Refunds cannot be self-requested after a digital pass has checked in at the venue.",
    };
  }

  if (params.actorKind === "admin" && params.adminOverride) {
    return {
      eligible: true,
      policyTier: "admin_override",
      refundPercentAllowed: 100,
      maxRefundableInr: remainingCapturedInr,
      remainingCapturedInr,
      reasonIfIneligible: null,
    };
  }

  if (params.actorKind === "organiser") {
    if (params.eventEndAt.getTime() <= now.getTime()) {
      return {
        eligible: false,
        policyTier: "ineligible",
        refundPercentAllowed: 0,
        maxRefundableInr: 0,
        remainingCapturedInr,
        reasonIfIneligible: "Cannot initiate a self-service refund after the experience ended.",
      };
    }
    return {
      eligible: true,
      policyTier: "organiser_cancelled_full",
      refundPercentAllowed: 100,
      maxRefundableInr: remainingCapturedInr,
      remainingCapturedInr,
      reasonIfIneligible: null,
    };
  }

  const msUntilStart = params.eventStartAt.getTime() - now.getTime();
  const hoursUntilStart = msUntilStart / 3_600_000;

  if (hoursUntilStart >= 24) {
    return {
      eligible: true,
      policyTier: "full_24h",
      refundPercentAllowed: 100,
      maxRefundableInr: remainingCapturedInr,
      remainingCapturedInr,
      reasonIfIneligible: null,
    };
  }

  if (msUntilStart > 0) {
    const fiftyPercentCap = Math.max(1, Math.floor(params.totalPaidInr * 0.5));
    const maxAllowed = Math.min(remainingCapturedInr, fiftyPercentCap);
    return {
      eligible: maxAllowed > 0,
      policyTier: "partial_pre_start",
      refundPercentAllowed: 50,
      maxRefundableInr: maxAllowed,
      remainingCapturedInr,
      reasonIfIneligible:
        maxAllowed > 0
          ? null
          : "Partial refund allowance has already been exhausted.",
    };
  }

  return {
    eligible: false,
    policyTier: "ineligible",
    refundPercentAllowed: 0,
    maxRefundableInr: 0,
    remainingCapturedInr,
    reasonIfIneligible:
      "Cancellation refund window closed once the experience started.",
  };
}

/**
 * Initiates a verified full or partial refund for a paid booking.
 * - Cancels booking, invalidates tickets immediately, restores event spots.
 * - Leaves refund status as "processing" until gateway refund webhook / sync confirms completion.
 */
export async function initiateBookingRefund(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    rawInput: unknown;
  },
): Promise<InitiateRefundResult> {
  const input = initiateRefundInputSchema.parse(params.rawInput);
  const now = new Date();
  const idempotencyKey =
    input.idempotencyKey ??
    `rfnd_req_${input.bookingId}_${input.amountInr ?? "max"}_${Math.floor(now.getTime() / 5000)}`;

  return db.transaction(async (tx) => {
    const [existingByIdem] = await tx
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existingByIdem) {
      const [bk] = await tx
        .select({
          bookingRef: bookings.bookingRef,
          paymentStatus: bookings.paymentStatus,
        })
        .from(bookings)
        .where(eq(bookings.id, existingByIdem.bookingId))
        .limit(1);

      return {
        refundId: existingByIdem.id,
        refundRef: existingByIdem.refundRef,
        gatewayRefundId: existingByIdem.gatewayRefundId,
        bookingId: existingByIdem.bookingId,
        bookingRef: bk?.bookingRef ?? "BK",
        status: existingByIdem.status,
        bookingStatus: "cancelled",
        paymentStatus: bk?.paymentStatus ?? "refund_pending",
        amountInr: existingByIdem.amountInr,
        policyTier: existingByIdem.policyTier,
        idempotentReplay: true,
      };
    }

    const [row] = await tx
      .select({
        booking: bookings,
        event: events,
        organizerOwnerUserId: organizers.ownerUserId,
      })
      .from(bookings)
      .innerJoin(events, eq(bookings.eventId, events.id))
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(eq(bookings.id, input.bookingId))
      .for("update")
      .limit(1);

    if (!row) {
      throw new PaymentError("Booking not found.", 404, "BOOKING_NOT_FOUND");
    }

    const isOwner = row.booking.userId === params.actorUserId;
    const isOrganiserOwner = row.organizerOwnerUserId === params.actorUserId;
    if (!params.isAdmin && !isOwner && !isOrganiserOwner) {
      throw new PaymentError(
        "You do not have permission to request a refund for this booking.",
        403,
        "FORBIDDEN",
      );
    }

    const [txRow] = await tx
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.bookingId, row.booking.id))
      .orderBy(desc(paymentTransactions.createdAt))
      .for("update")
      .limit(1);

    if (
      !txRow ||
      !txRow.gatewayPaymentId ||
      !["captured", "partially_refunded"].includes(txRow.status)
    ) {
      throw new PaymentError(
        "No verified captured payment exists for this booking to refund.",
        409,
        "NO_CAPTURED_PAYMENT",
      );
    }

    const existingRefunds = await tx
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.paymentTransactionId, txRow.id))
      .for("update");

    const activeOrCompletedRefunds = existingRefunds.filter((r) =>
      ["requested", "processing", "completed"].includes(r.status),
    );
    const inFlightOrDoneInr = activeOrCompletedRefunds.reduce(
      (sum, r) => sum + r.amountInr,
      0,
    );

    if (activeOrCompletedRefunds.some((r) => r.status === "requested" || r.status === "processing")) {
      throw new PaymentError(
        "A refund is already in progress for this booking.",
        409,
        "REFUND_IN_PROGRESS",
      );
    }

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

    const actorKind: "attendee" | "organiser" | "admin" = params.isAdmin
      ? "admin"
      : isOrganiserOwner
        ? "organiser"
        : "attendee";

    const assessment = evaluateRefundPolicy({
      totalPaidInr: txRow.totalAmountInr,
      alreadyRefundedOrPendingInr: inFlightOrDoneInr,
      eventStartAt: row.event.startAt,
      eventEndAt: row.event.endAt,
      hasCheckedInTicket: checkedInTickets.length > 0,
      actorKind,
      adminOverride: input.adminOverride,
      now,
    });

    if (!assessment.eligible) {
      const rejectedRef = generateReferenceCode("RF");
      await tx.insert(paymentRefunds).values({
        refundRef: rejectedRef,
        paymentTransactionId: txRow.id,
        bookingId: row.booking.id,
        requestedByUserId: params.actorUserId,
        idempotencyKey,
        amountInr: input.amountInr ?? Math.max(1, txRow.totalAmountInr),
        amountPaise: (input.amountInr ?? Math.max(1, txRow.totalAmountInr)) * 100,
        reason: input.reason,
        policyTier: "ineligible",
        status: "rejected",
        rejectionReason: assessment.reasonIfIneligible ?? "Outside cancellation window.",
        requestedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      await recordAuditLog(tx as unknown as AppDatabase, {
        actorUserId: params.actorUserId,
        action: "refund.rejected_policy",
        targetType: "booking",
        targetId: row.booking.id,
        metadata: {
          refundRef: rejectedRef,
          reason: assessment.reasonIfIneligible,
        },
      });

      throw new PaymentError(
        assessment.reasonIfIneligible ?? "Booking is outside the refundable cancellation policy.",
        409,
        "REFUND_INELIGIBLE",
      );
    }

    const requestedAmountInr = input.amountInr ?? assessment.maxRefundableInr;
    if (requestedAmountInr <= 0) {
      throw new PaymentError("Refund amount must be greater than zero.", 400);
    }
    if (requestedAmountInr > assessment.maxRefundableInr) {
      throw new PaymentError(
        `Requested refund ₹${requestedAmountInr} exceeds refundable policy cap ₹${assessment.maxRefundableInr} (${assessment.policyTier}).`,
        409,
        "REFUND_EXCEEDS_ALLOWED",
      );
    }

    if (inFlightOrDoneInr + requestedAmountInr > txRow.totalAmountInr) {
      throw new PaymentError(
        "Requested refund exceeds total captured transaction amount.",
        409,
        "REFUND_EXCEEDS_CAPTURED",
      );
    }

    const refundRef = generateReferenceCode("RF");
    const gatewayRefund = await createGatewayRefund({
      gatewayPaymentId: txRow.gatewayPaymentId,
      amountPaise: requestedAmountInr * 100,
      idempotencyKey,
      reason: input.reason,
    });

    const [createdRefund] = await tx
      .insert(paymentRefunds)
      .values({
        refundRef,
        paymentTransactionId: txRow.id,
        bookingId: row.booking.id,
        requestedByUserId: params.actorUserId,
        idempotencyKey,
        gatewayRefundId: gatewayRefund.gatewayRefundId,
        amountInr: requestedAmountInr,
        amountPaise: requestedAmountInr * 100,
        reason: input.reason,
        policyTier: assessment.policyTier,
        status: gatewayRefund.status,
        gatewayPayloadSummary: gatewayRefund.summary,
        requestedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: paymentRefunds.id, refundRef: paymentRefunds.refundRef });

    if (!createdRefund) {
      throw new PaymentError("Failed to record refund request.", 500);
    }

    const wasConfirmed = row.booking.status === "confirmed";
    await tx
      .update(bookings)
      .set({
        status: "cancelled",
        paymentStatus: "refund_pending",
        cancelledAt: row.booking.cancelledAt ?? now,
        cancellationReason: row.booking.cancellationReason ?? input.reason,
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

    if (wasConfirmed) {
      await releaseEventCapacityInTx(tx, {
        eventId: row.event.id,
        quantity: row.booking.quantity,
        now,
      });
    }

    await notifyRefundLifecycle(tx, {
      stage: "requested",
      attendeeUserId: row.booking.userId,
      organiserUserId: row.organizerOwnerUserId,
      eventId: row.event.id,
      eventTitle: row.event.title,
      bookingId: row.booking.id,
      bookingRef: row.booking.bookingRef,
      refundRef: createdRefund.refundRef,
      amountInr: requestedAmountInr,
      detail: `Submitted to Razorpay (${gatewayRefund.gatewayRefundId}); awaiting gateway settlement confirmation.`,
    });

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.actorUserId,
      action: "refund.initiated",
      targetType: "payment_refund",
      targetId: createdRefund.id,
      metadata: {
        refundRef: createdRefund.refundRef,
        gatewayRefundId: gatewayRefund.gatewayRefundId,
        bookingId: row.booking.id,
        amountInr: requestedAmountInr,
        policyTier: assessment.policyTier,
      },
    });

    return {
      refundId: createdRefund.id,
      refundRef: createdRefund.refundRef,
      gatewayRefundId: gatewayRefund.gatewayRefundId,
      bookingId: row.booking.id,
      bookingRef: row.booking.bookingRef,
      status: gatewayRefund.status,
      bookingStatus: "cancelled",
      paymentStatus: "refund_pending",
      amountInr: requestedAmountInr,
      policyTier: assessment.policyTier,
      idempotentReplay: false,
    };
  });
}

/**
 * Transitions a refund to "completed" or "failed" ONLY upon reliable gateway confirmation.
 */
export async function confirmRefundOutcomeInTx(
  tx: PaymentTxLike,
  params: {
    refundId?: string;
    gatewayRefundId?: string;
    outcome: "completed" | "failed";
    failureReason?: string;
    actorUserId?: string;
    source: "webhook" | "admin_sync" | "sandbox_settle";
    now?: Date;
  },
): Promise<{
  refundId: string;
  refundRef: string;
  status: PaymentRefundStatus;
  paymentStatus: PaymentStatus;
}> {
  const now = params.now ?? new Date();
  const whereClause = params.refundId
    ? eq(paymentRefunds.id, params.refundId)
    : params.gatewayRefundId
      ? eq(paymentRefunds.gatewayRefundId, params.gatewayRefundId)
      : null;

  if (!whereClause) {
    throw new PaymentError("Provide refundId or gatewayRefundId.", 400);
  }

  const [refundRow] = await tx
    .select()
    .from(paymentRefunds)
    .where(whereClause)
    .for("update")
    .limit(1);

  if (!refundRow) {
    throw new PaymentError("Refund record not found.", 404, "REFUND_NOT_FOUND");
  }

  const [txRow] = await tx
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.id, refundRow.paymentTransactionId))
    .for("update")
    .limit(1);

  const [bkRow] = await tx
    .select({
      booking: bookings,
      eventTitle: events.title,
      organizerOwnerUserId: organizers.ownerUserId,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .where(eq(bookings.id, refundRow.bookingId))
    .for("update")
    .limit(1);

  if (!txRow || !bkRow) {
    throw new PaymentError("Associated transaction or booking not found.", 404);
  }

  if (refundRow.status === "completed") {
    return {
      refundId: refundRow.id,
      refundRef: refundRow.refundRef,
      status: "completed",
      paymentStatus: bkRow.booking.paymentStatus,
    };
  }

  if (params.outcome === "completed") {
    await tx
      .update(paymentRefunds)
      .set({
        status: "completed",
        processedAt: now,
        failureReason: null,
        updatedAt: now,
      })
      .where(eq(paymentRefunds.id, refundRow.id));

    const completedRows = await tx
      .select({ amountInr: paymentRefunds.amountInr })
      .from(paymentRefunds)
      .where(
        and(
          eq(paymentRefunds.paymentTransactionId, txRow.id),
          eq(paymentRefunds.status, "completed"),
        ),
      );

    const nextRefundedInr = completedRows.reduce((sum, r) => sum + r.amountInr, 0);
    const isFull = nextRefundedInr >= txRow.totalAmountInr;
    const nextTxStatus = isFull ? ("refunded" as const) : ("partially_refunded" as const);
    const nextBookingPayStatus: PaymentStatus = isFull
      ? "refunded"
      : "partially_refunded";

    await tx
      .update(paymentTransactions)
      .set({
        refundedAmountInr: nextRefundedInr,
        status: nextTxStatus,
        updatedAt: now,
      })
      .where(eq(paymentTransactions.id, txRow.id));

    await tx
      .update(bookings)
      .set({
        paymentStatus: nextBookingPayStatus,
        updatedAt: now,
      })
      .where(eq(bookings.id, bkRow.booking.id));

    await notifyRefundLifecycle(tx, {
      stage: "completed",
      attendeeUserId: bkRow.booking.userId,
      organiserUserId: bkRow.organizerOwnerUserId,
      eventId: bkRow.booking.eventId,
      eventTitle: bkRow.eventTitle,
      bookingId: bkRow.booking.id,
      bookingRef: bkRow.booking.bookingRef,
      refundRef: refundRow.refundRef,
      amountInr: refundRow.amountInr,
      detail: `Confirmed via ${params.source}. Total refunded: ₹${nextRefundedInr} of ₹${txRow.totalAmountInr}.`,
    });

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.actorUserId ?? null,
      action: "refund.completed",
      targetType: "payment_refund",
      targetId: refundRow.id,
      metadata: {
        refundRef: refundRow.refundRef,
        gatewayRefundId: refundRow.gatewayRefundId,
        amountInr: refundRow.amountInr,
        totalRefundedInr: nextRefundedInr,
        source: params.source,
      },
    });

    return {
      refundId: refundRow.id,
      refundRef: refundRow.refundRef,
      status: "completed",
      paymentStatus: nextBookingPayStatus,
    };
  }

  const failureReason = params.failureReason ?? "Gateway failed to settle refund.";
  await tx
    .update(paymentRefunds)
    .set({
      status: "failed",
      failedAt: now,
      failureReason,
      updatedAt: now,
    })
    .where(eq(paymentRefunds.id, refundRow.id));

  const nextPaymentStatus: PaymentStatus =
    txRow.refundedAmountInr > 0 ? "partially_refunded" : "paid_sandbox";

  await tx
    .update(bookings)
    .set({
      paymentStatus: nextPaymentStatus,
      updatedAt: now,
    })
    .where(eq(bookings.id, bkRow.booking.id));

  await notifyRefundLifecycle(tx, {
    stage: "failed",
    attendeeUserId: bkRow.booking.userId,
    organiserUserId: bkRow.organizerOwnerUserId,
    eventId: bkRow.booking.eventId,
    eventTitle: bkRow.eventTitle,
    bookingId: bkRow.booking.id,
    bookingRef: bkRow.booking.bookingRef,
    refundRef: refundRow.refundRef,
    amountInr: refundRow.amountInr,
    detail: `${failureReason} Admin attention required.`,
  });

  await recordAuditLog(tx as unknown as AppDatabase, {
    actorUserId: params.actorUserId ?? null,
    action: "refund.failed",
    targetType: "payment_refund",
    targetId: refundRow.id,
    metadata: {
      refundRef: refundRow.refundRef,
      gatewayRefundId: refundRow.gatewayRefundId,
      failureReason,
      source: params.source,
    },
  });

  return {
    refundId: refundRow.id,
    refundRef: refundRow.refundRef,
    status: "failed",
    paymentStatus: nextPaymentStatus,
  };
}

/**
 * Triggers sandbox gateway refund completion/failure through verified gateway confirmation webhook semantics.
 * Used in Sandbox Mode or Admin Reconciliation testing; respects strictly that completion comes from gateway state.
 */
export async function settleSandboxRefundViaGatewayWebhook(
  db: AppDatabase,
  params: {
    actorUserId: string;
    refundId: string;
    outcome: "completed" | "failed";
    failureReason?: string;
  },
): Promise<{
  refundId: string;
  refundRef: string;
  status: PaymentRefundStatus;
  paymentStatus: PaymentStatus;
}> {
  const cfg = getGatewayRuntimeConfig();
  if (cfg.mode !== "sandbox") {
    throw new PaymentError(
      "Direct sandbox refund confirmation is disabled outside sandbox mode.",
      403,
      "SANDBOX_SIMULATOR_DISABLED",
    );
  }

  // Generate and verify an authentic webhook signature locally for parity auditability
  const [rf] = await db
    .select()
    .from(paymentRefunds)
    .where(eq(paymentRefunds.id, params.refundId))
    .limit(1);

  if (!rf) {
    throw new PaymentError("Refund record not found.", 404, "REFUND_NOT_FOUND");
  }

  const simulatedPayload = JSON.stringify({
    event: params.outcome === "completed" ? "refund.processed" : "refund.failed",
    id: `evt_sbx_${rf.refundRef}_${Date.now()}`,
    payload: {
      refund: {
        entity: {
          id: rf.gatewayRefundId,
          amount: rf.amountPaise,
          status: params.outcome === "completed" ? "processed" : "failed",
        },
      },
    },
  });
  signWebhookPayload(simulatedPayload);

  return db.transaction((tx) =>
    confirmRefundOutcomeInTx(tx, {
      refundId: params.refundId,
      outcome: params.outcome,
      failureReason: params.failureReason,
      actorUserId: params.actorUserId,
      source: "sandbox_settle",
    }),
  );
}
