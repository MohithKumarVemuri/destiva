import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  bookings,
  events,
  organizers,
  paymentRefunds,
  paymentTransactions,
  users,
  webhookEvents,
  type BookingStatus,
  type PaymentRefundStatus,
  type PaymentStatus,
  type PaymentTransactionStatus,
  type WebhookProcessingStatus,
} from "@/db/schema";
import {
  calculateCheckoutPricing,
  getGatewayRuntimeConfig,
  type ActiveGatewayMode,
  type CheckoutPricingBreakdown,
} from "@/server/modules/payments/gateway";
import {
  evaluateRefundPolicy,
  type RefundEligibilityAssessment,
} from "@/server/modules/payments/refunds";
import {
  deriveCancellationPolicySummary,
  type CancellationPolicySummary,
} from "@/server/modules/payments/service";

export interface CheckoutPageSummaryDto {
  event: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    startAt: Date;
    endAt: Date;
    timezone: string;
    venueName: string;
    address: string;
    posterUrl: string | null;
    organizerName: string;
    priceMode: "free" | "paid" | "enquiry";
    unitPriceInr: number;
    capacity: number | null;
    registeredCount: number;
    remainingSpots: number | null;
    capacityReliable: boolean;
    availabilityMode: string;
    status: string;
  };
  gatewayMode: ActiveGatewayMode;
  pricing: CheckoutPricingBreakdown;
  cancellationPolicy: CancellationPolicySummary;
  existingBooking: {
    id: string;
    bookingRef: string;
    status: BookingStatus;
    paymentStatus: PaymentStatus;
    quantity: number;
    gatewayOrderId: string | null;
    checkoutExpiresAt: Date | null;
  } | null;
}

export async function getCheckoutPageSummary(
  db: AppDatabase,
  params: {
    userId: string;
    eventSlug: string;
    quantity?: number;
    allowDemoContent?: boolean;
  },
): Promise<CheckoutPageSummaryDto | null> {
  const env = getServerEnv();
  const allowDemo =
    typeof params.allowDemoContent === "boolean"
      ? params.allowDemoContent
      : env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production";

  const [row] = await db
    .select({
      event: events,
      organizerName: organizers.name,
    })
    .from(events)
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .where(eq(events.slug, params.eventSlug))
    .limit(1);

  if (!row || (row.event.isDemoContent && !allowDemo)) return null;
  const ev = row.event;
  const now = new Date();
  const qty = Math.max(1, Math.min(4, Math.round(params.quantity ?? 1)));
  const unitPriceInr = ev.priceMode === "paid" ? ev.priceAmountInr ?? 0 : 0;

  const existingBookings = await db
    .select()
    .from(bookings)
    .where(
      and(
        eq(bookings.userId, params.userId),
        eq(bookings.eventId, ev.id),
        inArray(bookings.status, ["confirmed", "pending", "awaiting_payment", "failed"]),
      ),
    )
    .orderBy(desc(bookings.createdAt))
    .limit(1);

  const existing = existingBookings[0] ?? null;
  let gatewayOrderId: string | null = null;

  if (existing && existing.status === "awaiting_payment") {
    const [tx] = await db
      .select({ gatewayOrderId: paymentTransactions.gatewayOrderId })
      .from(paymentTransactions)
      .where(eq(paymentTransactions.bookingId, existing.id))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(1);
    gatewayOrderId = tx?.gatewayOrderId ?? null;
  }

  // Count non-expired active hold spots cleanly
  const isUnexpiredHold =
    existing?.status === "awaiting_payment" &&
    existing.checkoutExpiresAt !== null &&
    existing.checkoutExpiresAt.getTime() > now.getTime();

  const remainingSpots =
    ev.capacity !== null ? Math.max(0, ev.capacity - ev.registeredCount) : null;

  const gatewayCfg = getGatewayRuntimeConfig();

  return {
    event: {
      id: ev.id,
      slug: ev.slug,
      title: ev.title,
      summary: ev.summary,
      startAt: ev.startAt,
      endAt: ev.endAt,
      timezone: ev.timezone,
      venueName: ev.venueName,
      address: ev.address,
      posterUrl: ev.posterUrl,
      organizerName: row.organizerName,
      priceMode: ev.priceMode,
      unitPriceInr,
      capacity: ev.capacity,
      registeredCount: ev.registeredCount,
      remainingSpots,
      capacityReliable: ev.capacityReliable,
      availabilityMode: ev.availabilityMode,
      status: ev.status,
    },
    gatewayMode: gatewayCfg.mode,
    pricing: calculateCheckoutPricing({ unitPriceInr, quantity: qty }),
    cancellationPolicy: deriveCancellationPolicySummary({
      priceMode: ev.priceMode,
      unitPriceInr,
      cancellationPolicy: ev.cancellationPolicy,
      startAt: ev.startAt,
    }),
    existingBooking:
      existing && (existing.status === "confirmed" || existing.status === "pending" || isUnexpiredHold || existing.status === "failed")
        ? {
            id: existing.id,
            bookingRef: existing.bookingRef,
            status: existing.status,
            paymentStatus: existing.paymentStatus,
            quantity: existing.quantity,
            gatewayOrderId,
            checkoutExpiresAt: existing.checkoutExpiresAt,
          }
        : null,
  };
}

export interface BookingReceiptDto {
  bookingId: string;
  bookingRef: string;
  receiptNumber: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  attendeeName: string;
  attendeeEmail: string;
  quantity: number;
  unitPriceInr: number;
  baseAmountInr: number;
  platformFeeInr: number;
  taxInr: number;
  discountInr: number;
  totalAmountInr: number;
  issuedAt: Date;
  eventTitle: string;
  eventSlug: string;
  eventStartAt: Date;
  eventEndAt: Date;
  venueName: string;
  address: string;
  organizerName: string;
  supportContact: string | null;
  transaction: {
    id: string;
    provider: string;
    mode: string;
    gatewayOrderId: string;
    gatewayPaymentId: string | null;
    status: PaymentTransactionStatus;
    methodHint: string | null;
    refundedAmountInr: number;
    paidAt: Date | null;
  } | null;
  refunds: Array<{
    id: string;
    refundRef: string;
    gatewayRefundId: string | null;
    amountInr: number;
    status: PaymentRefundStatus;
    policyTier: string;
    reason: string;
    requestedAt: Date;
    processedAt: Date | null;
  }>;
  refundEligibility: RefundEligibilityAssessment | null;
}

export async function getBookingReceiptDto(
  db: AppDatabase,
  params: { actorUserId: string; isAdmin: boolean; bookingId: string },
): Promise<BookingReceiptDto | null> {
  const [row] = await db
    .select({
      booking: bookings,
      event: events,
      organizerName: organizers.name,
      organizerOwnerUserId: organizers.ownerUserId,
      attendeeEmail: users.email,
    })
    .from(bookings)
    .innerJoin(events, eq(bookings.eventId, events.id))
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .innerJoin(users, eq(bookings.userId, users.id))
    .where(eq(bookings.id, params.bookingId))
    .limit(1);

  if (!row) return null;
  if (
    !params.isAdmin &&
    row.booking.userId !== params.actorUserId &&
    row.organizerOwnerUserId !== params.actorUserId
  ) {
    return null;
  }

  const [txRows, refundRows] = await Promise.all([
    db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.bookingId, row.booking.id))
      .orderBy(desc(paymentTransactions.createdAt))
      .limit(1),
    db
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.bookingId, row.booking.id))
      .orderBy(desc(paymentRefunds.createdAt)),
  ]);

  const txRow = txRows[0] ?? null;
  const activeOrDoneRefundsInr = refundRows
    .filter((r) => ["requested", "processing", "completed"].includes(r.status))
    .reduce((sum, r) => sum + r.amountInr, 0);

  const refundEligibility =
    txRow && ["captured", "partially_refunded"].includes(txRow.status)
      ? evaluateRefundPolicy({
          totalPaidInr: txRow.totalAmountInr,
          alreadyRefundedOrPendingInr: activeOrDoneRefundsInr,
          eventStartAt: row.event.startAt,
          eventEndAt: row.event.endAt,
          hasCheckedInTicket: false,
          actorKind: params.isAdmin
            ? "admin"
            : row.organizerOwnerUserId === params.actorUserId
              ? "organiser"
              : "attendee",
        })
      : null;

  return {
    bookingId: row.booking.id,
    bookingRef: row.booking.bookingRef,
    receiptNumber: row.booking.receiptNumber ?? `RCT-${row.booking.bookingRef}`,
    status: row.booking.status,
    paymentStatus: row.booking.paymentStatus,
    attendeeName: row.booking.attendeeName,
    attendeeEmail: row.attendeeEmail,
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
    issuedAt: txRow?.paidAt ?? row.booking.confirmedAt,
    eventTitle: row.event.title,
    eventSlug: row.event.slug,
    eventStartAt: row.event.startAt,
    eventEndAt: row.event.endAt,
    venueName: row.event.venueName,
    address: row.event.address,
    organizerName: row.organizerName,
    supportContact: row.event.supportContact,
    transaction: txRow
      ? {
          id: txRow.id,
          provider: txRow.provider,
          mode: txRow.mode,
          gatewayOrderId: txRow.gatewayOrderId,
          gatewayPaymentId: txRow.gatewayPaymentId,
          status: txRow.status,
          methodHint: txRow.methodHint,
          refundedAmountInr: txRow.refundedAmountInr,
          paidAt: txRow.paidAt,
        }
      : null,
    refunds: refundRows.map((r) => ({
      id: r.id,
      refundRef: r.refundRef,
      gatewayRefundId: r.gatewayRefundId,
      amountInr: r.amountInr,
      status: r.status,
      policyTier: r.policyTier,
      reason: r.reason,
      requestedAt: r.requestedAt,
      processedAt: r.processedAt,
    })),
    refundEligibility,
  };
}

export interface OrganizerFinancialLedgerDto {
  summary: {
    grossCapturedInr: number;
    refundedCompletedInr: number;
    refundsProcessingInr: number;
    netPayableEstimateInr: number;
    settledPayoutsInr: number;
    capturedCount: number;
    failedCount: number;
    settlementNotice: string;
  };
  transactions: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    receiptNumber: string;
    eventId: string;
    eventTitle: string;
    attendeeName: string;
    quantity: number;
    totalAmountInr: number;
    refundedAmountInr: number;
    status: PaymentTransactionStatus;
    mode: string;
    gatewayOrderId: string;
    gatewayPaymentId: string | null;
    paidAt: Date | null;
    createdAt: Date;
  }>;
  refunds: Array<{
    id: string;
    refundRef: string;
    bookingRef: string;
    eventTitle: string;
    amountInr: number;
    status: PaymentRefundStatus;
    policyTier: string;
    reason: string;
    requestedAt: Date;
    processedAt: Date | null;
  }>;
}

export async function getOrganizerFinancialLedger(
  db: AppDatabase,
  organizerId: string,
): Promise<OrganizerFinancialLedgerDto> {
  const [txRows, refundRows] = await Promise.all([
    db
      .select({
        tx: paymentTransactions,
        bookingRef: bookings.bookingRef,
        attendeeName: bookings.attendeeName,
        quantity: bookings.quantity,
        eventTitle: events.title,
      })
      .from(paymentTransactions)
      .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
      .innerJoin(events, eq(paymentTransactions.eventId, events.id))
      .where(eq(paymentTransactions.organizerId, organizerId))
      .orderBy(desc(paymentTransactions.createdAt)),
    db
      .select({
        refund: paymentRefunds,
        bookingRef: bookings.bookingRef,
        eventTitle: events.title,
      })
      .from(paymentRefunds)
      .innerJoin(
        paymentTransactions,
        eq(paymentRefunds.paymentTransactionId, paymentTransactions.id),
      )
      .innerJoin(bookings, eq(paymentRefunds.bookingId, bookings.id))
      .innerJoin(events, eq(bookings.eventId, events.id))
      .where(eq(paymentTransactions.organizerId, organizerId))
      .orderBy(desc(paymentRefunds.createdAt)),
  ]);

  const capturedStates: PaymentTransactionStatus[] = [
    "captured",
    "partially_refunded",
    "refunded",
  ];
  const capturedRows = txRows.filter((r) => capturedStates.includes(r.tx.status));

  const grossCapturedInr = capturedRows.reduce(
    (sum, r) => sum + r.tx.totalAmountInr,
    0,
  );
  const refundedCompletedInr = refundRows
    .filter((r) => r.refund.status === "completed")
    .reduce((sum, r) => sum + r.refund.amountInr, 0);
  const refundsProcessingInr = refundRows
    .filter((r) => r.refund.status === "requested" || r.refund.status === "processing")
    .reduce((sum, r) => sum + r.refund.amountInr, 0);

  const netPayableEstimateInr = Math.max(
    0,
    grossCapturedInr - refundedCompletedInr - refundsProcessingInr,
  );

  return {
    summary: {
      grossCapturedInr,
      refundedCompletedInr,
      refundsProcessingInr,
      netPayableEstimateInr,
      settledPayoutsInr: 0,
      capturedCount: capturedRows.length,
      failedCount: txRows.filter(
        (r) => r.tx.status === "failed" || r.tx.status === "expired",
      ).length,
      settlementNotice:
        "Sandbox payments verified · Automated payouts via Razorpay Route require live KYC approval.",
    },
    transactions: txRows.map((r) => ({
      id: r.tx.id,
      bookingId: r.tx.bookingId,
      bookingRef: r.bookingRef,
      receiptNumber: r.tx.receiptNumber,
      eventId: r.tx.eventId,
      eventTitle: r.eventTitle,
      attendeeName: r.attendeeName,
      quantity: r.quantity,
      totalAmountInr: r.tx.totalAmountInr,
      refundedAmountInr: r.tx.refundedAmountInr,
      status: r.tx.status,
      mode: r.tx.mode,
      gatewayOrderId: r.tx.gatewayOrderId,
      gatewayPaymentId: r.tx.gatewayPaymentId,
      paidAt: r.tx.paidAt,
      createdAt: r.tx.createdAt,
    })),
    refunds: refundRows.map((r) => ({
      id: r.refund.id,
      refundRef: r.refund.refundRef,
      bookingRef: r.bookingRef,
      eventTitle: r.eventTitle,
      amountInr: r.refund.amountInr,
      status: r.refund.status,
      policyTier: r.refund.policyTier,
      reason: r.refund.reason,
      requestedAt: r.refund.requestedAt,
      processedAt: r.refund.processedAt,
    })),
  };
}

export interface AdminFinancialOverviewDto {
  totals: {
    grossCapturedInr: number;
    refundedCompletedInr: number;
    refundsProcessingInr: number;
    netCapturedInr: number;
    capturedCount: number;
    failedCount: number;
    pendingPaymentCount: number;
    webhookProcessedCount: number;
    webhookRejectedCount: number;
    reconciliationMatched: boolean;
  };
  recentTransactions: Array<{
    id: string;
    bookingId: string;
    bookingRef: string;
    eventTitle: string;
    organizerName: string;
    attendeeEmail: string;
    totalAmountInr: number;
    refundedAmountInr: number;
    status: PaymentTransactionStatus;
    mode: string;
    gatewayOrderId: string;
    gatewayPaymentId: string | null;
    failureReason: string | null;
    signatureVerified: boolean;
    createdAt: Date;
  }>;
  refundQueue: Array<{
    id: string;
    refundRef: string;
    bookingId: string;
    bookingRef: string;
    eventTitle: string;
    gatewayRefundId: string | null;
    amountInr: number;
    status: PaymentRefundStatus;
    policyTier: string;
    reason: string;
    requestedAt: Date;
    processedAt: Date | null;
  }>;
  recentWebhooks: Array<{
    id: string;
    gatewayEventId: string;
    eventType: string;
    signatureValid: boolean;
    processingStatus: WebhookProcessingStatus;
    relatedOrderId: string | null;
    relatedPaymentId: string | null;
    relatedRefundId: string | null;
    errorMessage: string | null;
    receivedAt: Date;
  }>;
}

export async function getAdminFinancialOverview(
  db: AppDatabase,
): Promise<AdminFinancialOverviewDto> {
  const [txRows, refundRows, webhooks, [pendingBkCount], [ticketBookedCheck]] =
    await Promise.all([
      db
        .select({
          tx: paymentTransactions,
          bookingRef: bookings.bookingRef,
          eventTitle: events.title,
          organizerName: organizers.name,
          attendeeEmail: users.email,
        })
        .from(paymentTransactions)
        .innerJoin(bookings, eq(paymentTransactions.bookingId, bookings.id))
        .innerJoin(events, eq(paymentTransactions.eventId, events.id))
        .innerJoin(organizers, eq(paymentTransactions.organizerId, organizers.id))
        .innerJoin(users, eq(paymentTransactions.userId, users.id))
        .orderBy(desc(paymentTransactions.createdAt))
        .limit(30),
      db
        .select({
          refund: paymentRefunds,
          bookingRef: bookings.bookingRef,
          eventTitle: events.title,
        })
        .from(paymentRefunds)
        .innerJoin(bookings, eq(paymentRefunds.bookingId, bookings.id))
        .innerJoin(events, eq(bookings.eventId, events.id))
        .orderBy(desc(paymentRefunds.createdAt))
        .limit(30),
      db
        .select()
        .from(webhookEvents)
        .orderBy(desc(webhookEvents.receivedAt))
        .limit(20),
      db
        .select({ value: sql<number>`count(*)::int` })
        .from(bookings)
        .where(eq(bookings.status, "awaiting_payment")),
      db
        .select({ value: sql<number>`count(*)::int` })
        .from(bookings)
        .where(
          and(
            eq(bookings.status, "confirmed"),
            eq(bookings.paymentStatus, "paid_sandbox"),
          ),
        ),
    ]);

  const capturedRows = txRows.filter((r) =>
    ["captured", "partially_refunded", "refunded"].includes(r.tx.status),
  );
  const grossCapturedInr = capturedRows.reduce(
    (sum, r) => sum + r.tx.totalAmountInr,
    0,
  );
  const refundedCompletedInr = refundRows
    .filter((r) => r.refund.status === "completed")
    .reduce((sum, r) => sum + r.refund.amountInr, 0);
  const refundsProcessingInr = refundRows
    .filter((r) => r.refund.status === "requested" || r.refund.status === "processing")
    .reduce((sum, r) => sum + r.refund.amountInr, 0);

  const txRefundSum = capturedRows.reduce(
    (sum, r) => sum + r.tx.refundedAmountInr,
    0,
  );
  const reconciliationMatched =
    txRefundSum === refundedCompletedInr &&
    (ticketBookedCheck?.value ?? 0) <= capturedRows.length;

  return {
    totals: {
      grossCapturedInr,
      refundedCompletedInr,
      refundsProcessingInr,
      netCapturedInr: Math.max(0, grossCapturedInr - refundedCompletedInr),
      capturedCount: capturedRows.length,
      failedCount: txRows.filter(
        (r) => r.tx.status === "failed" || r.tx.status === "expired",
      ).length,
      pendingPaymentCount: pendingBkCount?.value ?? 0,
      webhookProcessedCount: webhooks.filter(
        (w) => w.processingStatus === "processed",
      ).length,
      webhookRejectedCount: webhooks.filter(
        (w) => w.processingStatus === "rejected_signature",
      ).length,
      reconciliationMatched,
    },
    recentTransactions: txRows.map((r) => ({
      id: r.tx.id,
      bookingId: r.tx.bookingId,
      bookingRef: r.bookingRef,
      eventTitle: r.eventTitle,
      organizerName: r.organizerName,
      attendeeEmail: r.attendeeEmail,
      totalAmountInr: r.tx.totalAmountInr,
      refundedAmountInr: r.tx.refundedAmountInr,
      status: r.tx.status,
      mode: r.tx.mode,
      gatewayOrderId: r.tx.gatewayOrderId,
      gatewayPaymentId: r.tx.gatewayPaymentId,
      failureReason: r.tx.failureReason,
      signatureVerified: r.tx.signatureVerified,
      createdAt: r.tx.createdAt,
    })),
    refundQueue: refundRows.map((r) => ({
      id: r.refund.id,
      refundRef: r.refund.refundRef,
      bookingId: r.refund.bookingId,
      bookingRef: r.bookingRef,
      eventTitle: r.eventTitle,
      gatewayRefundId: r.refund.gatewayRefundId,
      amountInr: r.refund.amountInr,
      status: r.refund.status,
      policyTier: r.refund.policyTier,
      reason: r.refund.reason,
      requestedAt: r.refund.requestedAt,
      processedAt: r.refund.processedAt,
    })),
    recentWebhooks: webhooks.map((w) => ({
      id: w.id,
      gatewayEventId: w.gatewayEventId,
      eventType: w.eventType,
      signatureValid: w.signatureValid,
      processingStatus: w.processingStatus,
      relatedOrderId: w.relatedOrderId,
      relatedPaymentId: w.relatedPaymentId,
      relatedRefundId: w.relatedRefundId,
      errorMessage: w.errorMessage,
      receivedAt: w.receivedAt,
    })),
  };
}
