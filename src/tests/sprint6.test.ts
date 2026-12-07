import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { clearEnvCacheForTest } from "@/config/env";
import { createTestDb, type AppDatabase } from "@/db";
import {
  auditLogs,
  bookings,
  events,
  paymentRefunds,
  paymentTransactions,
  tickets,
  webhookEvents,
} from "@/db/schema";
import { DEMO_ACCOUNT_PASSWORD, seedDatabase } from "@/db/seed";
import { authenticateUser, registerUser } from "@/server/modules/auth/service";
import {
  BookingError,
  createBooking,
  getBookingDetailForUser,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { listNotificationsForUser } from "@/server/modules/notifications/service";
import {
  createOrganizerEvent,
  getOrganizerCommandInsights,
  getOrganizerForUser,
} from "@/server/modules/organiser/service";
import { expireStalePendingCheckoutsInTx } from "@/server/modules/payments/capacity";
import {
  calculateCheckoutPricing,
  PaymentError,
  signCheckoutSignature,
  signWebhookPayload,
} from "@/server/modules/payments/gateway";
import {
  getAdminFinancialOverview,
  getBookingReceiptDto,
  getOrganizerFinancialLedger,
} from "@/server/modules/payments/ledger";
import {
  evaluateRefundPolicy,
  initiateBookingRefund,
} from "@/server/modules/payments/refunds";
import {
  authorizeSandboxPaymentForBooking,
  failOrAbandonCheckout,
  initiateCheckout,
  processRazorpayWebhook,
  verifyCheckoutPayment,
} from "@/server/modules/payments/service";

describe("Sprint 4.6 — Payments, Refunds & Transaction Reliability", () => {
  let dbHandle: Awaited<ReturnType<typeof createTestDb>>;
  let db: AppDatabase;

  before(async () => {
    dbHandle = await createTestDb();
    db = dbHandle.db;
    await seedDatabase(db);
  });

  after(async () => {
    clearEnvCacheForTest();
    delete process.env.RAZORPAY_KEY_ID;
    await dbHandle.close();
  });

  it("blocks live Razorpay keys in sandbox config and calculates honest server pricing", () => {
    const pricing = calculateCheckoutPricing({ unitPriceInr: 450, quantity: 2 });
    assert.equal(pricing.baseAmountInr, 900);
    assert.equal(pricing.platformFeeInr, 0);
    assert.equal(pricing.taxInr, 0);
    assert.equal(pricing.discountInr, 0);
    assert.equal(pricing.totalAmountInr, 900);
    assert.equal(pricing.amountPaise, 90_000);

    process.env.RAZORPAY_KEY_ID = "rzp_live_forbidden";
    clearEnvCacheForTest();
    assert.throws(
      () => calculateCheckoutPricing({ unitPriceInr: 450, quantity: 1 }),
      /Live Razorpay credentials/,
    );
    delete process.env.RAZORPAY_KEY_ID;
    clearEnvCacheForTest();
  });

  it("completes end-to-end sandbox payments, blocks tampered signatures, handles failure/retry & expiration, and confirms refunds via webhooks", async () => {
    const orgAuth = await authenticateUser(db, {
      email: "organiser.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    const attendeeAuth = await authenticateUser(db, {
      email: "attendee.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    const organiserUserId = orgAuth.user.userId;
    const attendeeUserId = attendeeAuth.user.userId;
    const organizer = (await getOrganizerForUser(db, organiserUserId))!;
    assert.ok(organizer);

    const feed = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", limit: 5 },
      new Set(),
    );
    const catId = feed.events[0]!.category.id;

    // Event A: >48h ahead (full 100% refund eligible)
    const start48h = new Date(Date.now() + 48 * 3_600_000).toISOString();
    const end50h = new Date(Date.now() + 50 * 3_600_000).toISOString();
    const paidEvent = await createOrganizerEvent(db, {
      actorUserId: organiserUserId,
      organizer,
      isAdmin: false,
      rawInput: {
        title: "Vijayawada Sunset Kayak & Coffee Club",
        summary: "Paid riverside expedition used for Sprint 4.6 gateway QA.",
        description: "End-to-end Razorpay Sandbox checkout, refund and ledger QA.",
        categoryId: catId,
        eventType: "class_workshop",
        startAt: start48h,
        endAt: end50h,
        citySlug: "vijayawada",
        localitySlug: "bhavanipuram",
        venueName: "Bhavanipuram Berm Park Jetty",
        address: "Berm Park Road, Vijayawada",
        indoorOutdoor: "outdoor",
        priceMode: "paid",
        priceAmountInr: 500,
        capacity: 3,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    // Event B: ~6h ahead (50% partial refund window)
    const start6h = new Date(Date.now() + 6 * 3_600_000).toISOString();
    const end8h = new Date(Date.now() + 8 * 3_600_000).toISOString();
    const lateWindowEvent = await createOrganizerEvent(db, {
      actorUserId: organiserUserId,
      organizer,
      isAdmin: false,
      rawInput: {
        title: "Tonight Floodlit Padel Clash",
        summary: "Within-24h partial refund verification event.",
        description: "Event starting in 6 hours for testing partial refund limits.",
        categoryId: catId,
        eventType: "sports_slot",
        startAt: start6h,
        endAt: end8h,
        citySlug: "vijayawada",
        venueName: "MG Road Padel Hub",
        address: "MG Road, Vijayawada",
        priceMode: "paid",
        priceAmountInr: 600,
        capacity: 4,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    // Free Event C
    const freeEvent = await createOrganizerEvent(db, {
      actorUserId: organiserUserId,
      organizer,
      isAdmin: false,
      rawInput: {
        title: "Free Morning Heritage Walk",
        summary: "Zero-gateway free booking verification.",
        description: "Free community walk ensuring zero gateway order calls.",
        categoryId: catId,
        eventType: "meetup",
        startAt: start48h,
        endAt: end50h,
        citySlug: "vijayawada",
        venueName: "Undavalli Gates",
        address: "Undavalli, Vijayawada",
        priceMode: "free",
        capacity: 10,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    // 1. Free flow confirms immediately with zero gateway transaction records
    const freeCheckout = await initiateCheckout(db, {
      userId: attendeeUserId,
      rawInput: { eventId: freeEvent.id, quantity: 1 },
    });
    assert.equal(freeCheckout.flow, "free_confirmed");
    assert.equal(freeCheckout.status, "confirmed");
    assert.equal(freeCheckout.paymentStatus, "free");
    assert.equal(freeCheckout.ticketRefs.length, 1);
    assert.equal(freeCheckout.paymentOrder, null);
    const freeTxCheck = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.bookingId, freeCheckout.bookingId));
    assert.equal(freeTxCheck.length, 0);

    // 2. Direct unpaid booking call on paid event MUST fail
    await assert.rejects(
      () =>
        createBooking(db, {
          userId: attendeeUserId,
          rawInput: { eventId: paidEvent.id, quantity: 1 },
        }),
      (err: BookingError) => err.code === "PAYMENT_REQUIRED",
    );

    // 3. Initiate paid checkout -> awaiting_payment + 0 tickets + capacity held
    const init1 = await initiateCheckout(db, {
      userId: attendeeUserId,
      rawInput: {
        eventId: paidEvent.id,
        quantity: 2,
        attendeeName: "Meera Rao",
      },
    });
    assert.equal(init1.flow, "requires_payment");
    assert.equal(init1.status, "awaiting_payment");
    assert.equal(init1.paymentStatus, "pending_payment");
    assert.equal(init1.breakdown.totalAmountInr, 1000);
    assert.equal(init1.ticketRefs.length, 0);
    const unpaidTickets = await db
      .select()
      .from(tickets)
      .where(eq(tickets.bookingId, init1.bookingId));
    assert.equal(unpaidTickets.length, 0, "Unpaid booking must NOT generate tickets");

    // 4. Tampered signature rejected & tickets remain unissued
    await assert.rejects(
      () =>
        verifyCheckoutPayment(db, {
          actorUserId: attendeeUserId,
          rawInput: {
            bookingId: init1.bookingId,
            gatewayOrderId: init1.paymentOrder!.gatewayOrderId,
            gatewayPaymentId: "pay_tampered_999",
            signature: "0".repeat(64),
          },
        }),
      (err: PaymentError) => err.code === "INVALID_PAYMENT_SIGNATURE",
    );

    // Cross-user verification hijack attempt blocked
    const secondUser = await registerUser(db, {
      displayName: "Second Seeker",
      email: "second.pay@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });
    const validSigForInit1 = signCheckoutSignature(
      init1.paymentOrder!.gatewayOrderId,
      "pay_hijack_001",
    );
    await assert.rejects(
      () =>
        verifyCheckoutPayment(db, {
          actorUserId: secondUser.user.userId,
          rawInput: {
            bookingId: init1.bookingId,
            gatewayOrderId: init1.paymentOrder!.gatewayOrderId,
            gatewayPaymentId: "pay_hijack_001",
            signature: validSigForInit1,
          },
        }),
      (err: PaymentError) => err.code === "FORBIDDEN",
    );

    // 5. Simulate payment failure -> booking failed, capacity released, 0 tickets, then retry works
    const failedOutcome = await failOrAbandonCheckout(db, {
      actorUserId: attendeeUserId,
      rawInput: {
        bookingId: init1.bookingId,
        gatewayOrderId: init1.paymentOrder!.gatewayOrderId,
        reason: "Insufficient test balance",
      },
    });
    assert.equal(failedOutcome.status, "failed");
    const [evAfterFail] = await db
      .select()
      .from(events)
      .where(eq(events.id, paidEvent.id));
    assert.equal(evAfterFail?.registeredCount, 0);

    // Retry checkout -> simulate sandbox success -> verified HMAC -> confirmed + 2 tickets
    const retryInit = await initiateCheckout(db, {
      userId: attendeeUserId,
      rawInput: { eventId: paidEvent.id, quantity: 2, attendeeName: "Meera Rao" },
    });
    const capturedRes = await authorizeSandboxPaymentForBooking(db, {
      actorUserId: attendeeUserId,
      rawInput: {
        bookingId: retryInit.bookingId,
        scenario: "success",
        methodHint: "upi",
      },
    });
    assert.equal(capturedRes.outcome, "captured");
    if (capturedRes.outcome === "captured") {
      assert.equal(capturedRes.verification.status, "confirmed");
      assert.equal(capturedRes.verification.paymentStatus, "paid_sandbox");
      assert.equal(capturedRes.verification.ticketRefs.length, 2);

      // Duplicate callback / replay protection
      const replay = await verifyCheckoutPayment(db, {
        actorUserId: attendeeUserId,
        rawInput: {
          bookingId: retryInit.bookingId,
          gatewayOrderId: capturedRes.verification.gatewayOrderId,
          gatewayPaymentId: capturedRes.verification.gatewayPaymentId,
          signature: signCheckoutSignature(
            capturedRes.verification.gatewayOrderId,
            capturedRes.verification.gatewayPaymentId,
          ),
        },
      });
      assert.equal(replay.idempotent, true);
      assert.equal(replay.ticketRefs.length, 2);
    }

    // 6. Webhook invalid signature rejected; valid payment.captured webhook confirms & deduplicates
    const thirdUser = await registerUser(db, {
      displayName: "Webhook Seeker",
      email: "webhook.pay@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });
    const whCheckout = await initiateCheckout(db, {
      userId: thirdUser.user.userId,
      rawInput: { eventId: paidEvent.id, quantity: 1, attendeeName: "Webhook User" },
    });
    // Event now full (2 + 1 = 3)
    const [evFull] = await db.select().from(events).where(eq(events.id, paidEvent.id));
    assert.equal(evFull?.status, "full");

    const webhookBody = JSON.stringify({
      event: "payment.captured",
      id: "evt_razorpay_test_1001",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_captured_1001",
            order_id: whCheckout.paymentOrder!.gatewayOrderId,
            method: "card",
          },
        },
      },
    });

    await assert.rejects(
      () =>
        processRazorpayWebhook(db, {
          rawBody: webhookBody,
          signatureHeader: "bad_sig_deadbeef",
        }),
      (err: PaymentError) => err.code === "INVALID_WEBHOOK_SIGNATURE",
    );

    const validWhSig = signWebhookPayload(webhookBody);
    const whOk = await processRazorpayWebhook(db, {
      rawBody: webhookBody,
      signatureHeader: validWhSig,
    });
    assert.equal(whOk.processingStatus, "processed");

    const whConfirmedDetail = await getBookingDetailForUser(
      db,
      thirdUser.user.userId,
      whCheckout.bookingId,
    );
    assert.equal(whConfirmedDetail?.status, "confirmed");
    assert.equal(whConfirmedDetail?.tickets.length, 1);

    // Replay same webhook -> ignored_duplicate
    const whDup = await processRazorpayWebhook(db, {
      rawBody: webhookBody,
      signatureHeader: validWhSig,
    });
    assert.equal(whDup.processingStatus, "ignored_duplicate");

    // 7. Receipt generation check
    const receipt = await getBookingReceiptDto(db, {
      actorUserId: attendeeUserId,
      isAdmin: false,
      bookingId: retryInit.bookingId,
    });
    assert.ok(receipt);
    assert.equal(receipt.totalAmountInr, 1000);
    assert.equal(receipt.receiptNumber, retryInit.receiptNumber);

    // 8. Refund initiation stays "processing" until verified refund.processed webhook, prevents duplicate concurrent refunds, & voids tickets!
    const fullRefundInit = await initiateBookingRefund(db, {
      actorUserId: attendeeUserId,
      isAdmin: false,
      rawInput: {
        bookingId: retryInit.bookingId,
        reason: "Schedule conflict 48h out",
        idempotencyKey: "idem_full_refund_1",
      },
    });
    assert.equal(fullRefundInit.status, "processing");
    assert.equal(fullRefundInit.paymentStatus, "refund_pending");
    assert.equal(fullRefundInit.amountInr, 1000);

    // Idempotent key replay returns exact refund, non-idempotent second request blocked by REFUND_IN_PROGRESS
    const idemReplay = await initiateBookingRefund(db, {
      actorUserId: attendeeUserId,
      isAdmin: false,
      rawInput: {
        bookingId: retryInit.bookingId,
        reason: "Retry click",
        idempotencyKey: "idem_full_refund_1",
      },
    });
    assert.equal(idemReplay.idempotentReplay, true);

    await assert.rejects(
      () =>
        initiateBookingRefund(db, {
          actorUserId: attendeeUserId,
          isAdmin: false,
          rawInput: {
            bookingId: retryInit.bookingId,
            reason: "Concurrent second refund attempt",
            idempotencyKey: "idem_full_refund_2",
          },
        }),
      (err: PaymentError) => err.code === "REFUND_IN_PROGRESS",
    );

    // Cancelled/refund-pending ticket cannot check in!
    const detailCancelled = await getBookingDetailForUser(
      db,
      attendeeUserId,
      retryInit.bookingId,
    );
    const voidedToken = detailCancelled!.tickets[0]!.qrToken;
    const scanVoided = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId: organizer.id,
      isAdmin: false,
      eventId: paidEvent.id,
      rawInput: { token: voidedToken, method: "qr" },
    });
    assert.equal(scanVoided.ok, false);
    assert.equal(scanVoided.outcome, "cancelled");

    // Gateway refund.processed webhook transitions refund to completed + refunded
    const refundWebhookBody = JSON.stringify({
      event: "refund.processed",
      id: "evt_refund_processed_1",
      payload: {
        refund: {
          entity: {
            id: fullRefundInit.gatewayRefundId,
            amount: 100_000,
            status: "processed",
          },
        },
      },
    });
    const refundWhRes = await processRazorpayWebhook(db, {
      rawBody: refundWebhookBody,
      signatureHeader: signWebhookPayload(refundWebhookBody),
    });
    assert.equal(refundWhRes.processingStatus, "processed");

    const [rfRow] = await db
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.id, fullRefundInit.refundId));
    assert.equal(rfRow?.status, "completed");

    const [bkAfterRefund] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, retryInit.bookingId));
    assert.equal(bkAfterRefund?.paymentStatus, "refunded");

    // 9. Within-24h partial refund cap enforcement (600 INR -> max 300 INR) + over-refund guard
    const lateCheckout = await initiateCheckout(db, {
      userId: attendeeUserId,
      rawInput: { eventId: lateWindowEvent.id, quantity: 1 },
    });
    await authorizeSandboxPaymentForBooking(db, {
      actorUserId: attendeeUserId,
      rawInput: { bookingId: lateCheckout.bookingId, scenario: "success" },
    });

    await assert.rejects(
      () =>
        initiateBookingRefund(db, {
          actorUserId: attendeeUserId,
          isAdmin: false,
          rawInput: {
            bookingId: lateCheckout.bookingId,
            amountInr: 450,
            reason: "Asking more than 50% within 24h",
            idempotencyKey: "idem_over_cap",
          },
        }),
      (err: PaymentError) => err.code === "REFUND_EXCEEDS_ALLOWED",
    );

    const partialRf = await initiateBookingRefund(db, {
      actorUserId: attendeeUserId,
      isAdmin: false,
      rawInput: {
        bookingId: lateCheckout.bookingId,
        amountInr: 300,
        reason: "Accept 50% policy refund",
        idempotencyKey: "idem_partial_ok",
      },
    });
    assert.equal(partialRf.amountInr, 300);
    assert.equal(partialRf.policyTier, "partial_pre_start");

    const partialWh = JSON.stringify({
      event: "refund.processed",
      id: "evt_refund_partial_1",
      payload: {
        refund: {
          entity: {
            id: partialRf.gatewayRefundId,
            amount: 30_000,
            status: "processed",
          },
        },
      },
    });
    await processRazorpayWebhook(db, {
      rawBody: partialWh,
      signatureHeader: signWebhookPayload(partialWh),
    });

    const [bkPartial] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, lateCheckout.bookingId));
    assert.equal(bkPartial?.paymentStatus, "partially_refunded");

    // Policy check for already checked-in booking
    const checkPolicy = evaluateRefundPolicy({
      totalPaidInr: 500,
      alreadyRefundedOrPendingInr: 0,
      eventStartAt: new Date(Date.now() + 72 * 3_600_000),
      eventEndAt: new Date(Date.now() + 74 * 3_600_000),
      hasCheckedInTicket: true,
      actorKind: "attendee",
    });
    assert.equal(checkPolicy.eligible, false);

    // 10. Checkout expiry releases capacity cleanly
    const expUser = await registerUser(db, {
      displayName: "Expiring Seeker",
      email: "expiring.pay@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });
    const expCheckout = await initiateCheckout(db, {
      userId: expUser.user.userId,
      rawInput: { eventId: paidEvent.id, quantity: 1 },
    });
    await db
      .update(bookings)
      .set({ checkoutExpiresAt: new Date(Date.now() - 60_000) })
      .where(eq(bookings.id, expCheckout.bookingId));

    const expiredCount = await db.transaction((tx) =>
      expireStalePendingCheckoutsInTx(tx, { eventId: paidEvent.id }),
    );
    assert.equal(expiredCount, 1);

    // 11. Organiser & Admin ledgers report accurate totals + honest settlement notice
    const orgLedger = await getOrganizerFinancialLedger(db, organizer.id);
    // Gross captured: retryInit (1000) + whCheckout (500) + lateCheckout (600) = 2100
    assert.equal(orgLedger.summary.grossCapturedInr, 2100);
    // Completed refunds: 1000 + 300 = 1300
    assert.equal(orgLedger.summary.refundedCompletedInr, 1300);
    assert.equal(orgLedger.summary.netPayableEstimateInr, 800);
    assert.equal(orgLedger.summary.settledPayoutsInr, 0);

    const orgInsights = await getOrganizerCommandInsights(db, organizer.id);
    assert.equal(orgInsights.settledRevenueInr, 0);

    const adminFinance = await getAdminFinancialOverview(db);
    assert.equal(adminFinance.totals.reconciliationMatched, true);
    assert.ok(adminFinance.totals.webhookRejectedCount >= 1);
    assert.ok(adminFinance.totals.webhookProcessedCount >= 3);

    // Notifications & Audit logs verified
    const attendeeNotifs = await listNotificationsForUser(db, attendeeUserId, {
      audience: "attendee",
    });
    assert.ok(
      attendeeNotifs.notifications.some((n) => n.type === "payment_captured"),
    );
    assert.ok(
      attendeeNotifs.notifications.some((n) => n.type === "refund_completed"),
    );

    const auditRows = await db.select().from(auditLogs);
    assert.ok(
      auditRows.some((a) => a.action === "payment.signature_rejected"),
    );
    assert.ok(auditRows.some((a) => a.action === "refund.completed"));

    const whLogs = await db.select().from(webhookEvents);
    assert.ok(whLogs.length >= 4);
  });
});
