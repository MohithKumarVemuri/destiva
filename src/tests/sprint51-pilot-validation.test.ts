import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { clearEnvCacheForTest } from "@/config/env";
import { createTestDb, type AppDatabase } from "@/db";
import {
  bookings,
  categories,
  events,
  notifications,
  paymentRefunds,
  ticketCheckins,
  users,
} from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { registerUser } from "@/server/modules/auth/service";
import {
  BookingError,
  cancelBooking,
  createBooking,
  getBookingDetailForUser,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { getGrowthAnalyticsDashboard } from "@/server/modules/growth/analytics";
import { recordEventView } from "@/server/modules/growth/retention-loyalty";
import { reviewEntityVerification } from "@/server/modules/moderation/service";
import {
  createOrganizerEvent,
  getOrganizerForUser,
  transitionOrganizerEventStatus,
  updateOrganizerEvent,
  upsertOrganizerProfile,
} from "@/server/modules/organiser/service";
import {
  signCheckoutSignature,
  signWebhookPayload,
} from "@/server/modules/payments/gateway";
import { settleSandboxRefundViaGatewayWebhook } from "@/server/modules/payments/refunds";
import {
  failOrAbandonCheckout,
  initiateCheckout,
  processRazorpayWebhook,
  verifyCheckoutPayment,
} from "@/server/modules/payments/service";

describe("Sprint 5.1 — Vijayawada Pilot End-to-End & Edge-Case Validation", () => {
  let dbHandle: Awaited<ReturnType<typeof createTestDb>>;
  let db: AppDatabase;
  let adminUserId: string;

  before(async () => {
    dbHandle = await createTestDb();
    db = dbHandle.db;
    await seedDatabase(db, { includeDemoUsers: true });

    const [adminRow] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "admin.demo@destiva.local"))
      .limit(1);
    assert.ok(adminRow);
    adminUserId = adminRow.id;
  });

  after(async () => {
    clearEnvCacheForTest();
    await dbHandle.close();
  });

  it("validates Supabase poster URLs, paid/free bookings, failed & duplicate callbacks, duplicate QR scans, rescheduling, organiser cancel auto-refunds, and pilot funnel KPIs", async () => {
    const [sportsCat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, "sports"))
      .limit(1);
    assert.ok(sportsCat);

    const host = await registerUser(db, {
      displayName: "Pilot Court Host",
      email: "pilot.court.host@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      localitySlug: "benz-circle",
    });
    const attendeeA = await registerUser(db, {
      displayName: "Attendee Alpha",
      email: "attendee.alpha@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const attendeeB = await registerUser(db, {
      displayName: "Attendee Beta",
      email: "attendee.beta@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const attendeeC = await registerUser(db, {
      displayName: "Attendee Gamma",
      email: "attendee.gamma@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

    const org = await upsertOrganizerProfile(db, host.user.userId, {
      name: "Krishna Sports Collective",
      contactName: "Pilot Court Host",
      contactEmail: "pilot.court.host@example.com",
      contactPhone: "+91 98480 22334",
      organizerType: "sports_club",
      citySlug: "vijayawada",
      operatingArea: "Benz Circle",
      websiteUrl: "https://destiva.vercel.app",
      description:
        "Evening pickleball & badminton sessions around Benz Circle, Vijayawada.",
      acceptPolicy: true,
    });

    await reviewEntityVerification(db, {
      actorUserId: adminUserId,
      rawInput: {
        entityType: "organizer",
        entityId: org.id,
        verificationStatus: "verified",
        note: "Verified for Sprint 5.1 validation",
      },
    });
    const verifiedOrg = await getOrganizerForUser(db, host.user.userId);
    assert.ok(verifiedOrg);

    const startAt = new Date(Date.now() + 72 * 3_600_000).toISOString();
    const endAt = new Date(Date.now() + 74 * 3_600_000).toISOString();

    // 1. Paid event with Supabase Storage public URL
    const paidEv = await createOrganizerEvent(db, {
      actorUserId: host.user.userId,
      organizer: verifiedOrg,
      isAdmin: false,
      rawInput: {
        title: "Benz Circle Twilight Pickleball Mixer",
        summary: "Evening doubles mixer under floodlights at Benz Circle.",
        description:
          "Verified pilot session with paddles, court lighting, and QR digital entry.",
        categoryId: sportsCat.id,
        eventType: "sports_slot",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        venueName: "Benz Circle Arena",
        address: "MG Road Service Lane, Benz Circle, Vijayawada 520010",
        indoorOutdoor: "outdoor",
        priceMode: "paid",
        priceAmountInr: 400,
        capacity: 2,
        capacityReliable: true,
        availabilityMode: "instant",
        cancellationPolicy: "Full refund 24h+ before start; 100% if organiser cancels.",
        supportContact: "+91 98480 22334",
        posterUrl:
          "https://ndzsxpmvtmpnzktajkys.supabase.co/storage/v1/object/public/posters/pilot-test-poster.jpg",
        targetStatus: "published",
      },
    });
    assert.equal(paidEv.status, "published");

    // Track anonymous + signed-in event views (search-referred & direct)
    await recordEventView(db, {
      userId: null,
      eventId: paidEv.id,
      citySlug: "vijayawada",
      fromSearch: true,
    });
    await recordEventView(db, {
      userId: attendeeA.user.userId,
      eventId: paidEv.id,
      citySlug: "vijayawada",
      fromSearch: false,
    });

    // Discover verification
    const discovered = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", q: "Pickleball" },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(discovered.total, 1);

    // 2. Failed checkout attempt -> capacity released back
    const failedCheckout = await initiateCheckout(db, {
      userId: attendeeA.user.userId,
      rawInput: {
        eventId: paidEv.id,
        quantity: 2,
        attendeeName: "Attendee Alpha",
        showAvatarOnTicket: false,
      },
    });
    const abandoned = await failOrAbandonCheckout(db, {
      actorUserId: attendeeA.user.userId,
      rawInput: {
        bookingId: failedCheckout.bookingId,
        reason: "Payment card declined in test run",
        abandoned: false,
      },
    });
    assert.equal(abandoned.status, "failed");

    const [afterFailEv] = await db
      .select({ registeredCount: events.registeredCount, status: events.status })
      .from(events)
      .where(eq(events.id, paidEv.id));
    assert.equal(afterFailEv.registeredCount, 0);
    assert.equal(afterFailEv.status, "published");

    // 3. Successful checkout + duplicate checkout verification replay
    const checkoutA = await initiateCheckout(db, {
      userId: attendeeA.user.userId,
      rawInput: {
        eventId: paidEv.id,
        quantity: 1,
        attendeeName: "Attendee Alpha",
        showAvatarOnTicket: false,
      },
    });
    const payIdA = `pay_pilot_${Date.now()}_a`;
    const orderIdA = checkoutA.paymentOrder!.gatewayOrderId;
    const sigA = signCheckoutSignature(orderIdA, payIdA);
    const verifiedA = await verifyCheckoutPayment(db, {
      actorUserId: attendeeA.user.userId,
      rawInput: {
        bookingId: checkoutA.bookingId,
        gatewayOrderId: orderIdA,
        gatewayPaymentId: payIdA,
        signature: sigA,
        methodHint: "upi",
      },
    });
    assert.equal(verifiedA.status, "confirmed");
    assert.equal(verifiedA.idempotent, false);

    // Replay checkout verify (duplicate callback)
    const replayA = await verifyCheckoutPayment(db, {
      actorUserId: attendeeA.user.userId,
      rawInput: {
        bookingId: checkoutA.bookingId,
        gatewayOrderId: orderIdA,
        gatewayPaymentId: payIdA,
        signature: sigA,
      },
    });
    assert.equal(replayA.idempotent, true);
    assert.deepEqual(replayA.ticketRefs, verifiedA.ticketRefs);

    // Replay Razorpay webhook order.paid twice -> first processes idempotently, second ignored_duplicate
    const webhookPayload = JSON.stringify({
      id: `evt_pilot_${Date.now()}`,
      event: "order.paid",
      payload: {
        order: { entity: { id: orderIdA } },
        payment: { entity: { id: payIdA, order_id: orderIdA } },
      },
    });
    const webhookSig = signWebhookPayload(webhookPayload);
    const wh1 = await processRazorpayWebhook(db, {
      rawBody: webhookPayload,
      signatureHeader: webhookSig,
    });
    assert.equal(wh1.processingStatus, "processed");
    const wh2 = await processRazorpayWebhook(db, {
      rawBody: webhookPayload,
      signatureHeader: webhookSig,
    });
    assert.equal(wh2.processingStatus, "ignored_duplicate");

    // 4. Fill remaining capacity (Beta takes 1 seat -> event becomes full; Gamma blocked)
    const checkoutB = await initiateCheckout(db, {
      userId: attendeeB.user.userId,
      rawInput: {
        eventId: paidEv.id,
        quantity: 1,
        attendeeName: "Attendee Beta",
        showAvatarOnTicket: false,
      },
    });
    const payIdB = `pay_pilot_${Date.now()}_b`;
    const orderIdB = checkoutB.paymentOrder!.gatewayOrderId;
    await verifyCheckoutPayment(db, {
      actorUserId: attendeeB.user.userId,
      rawInput: {
        bookingId: checkoutB.bookingId,
        gatewayOrderId: orderIdB,
        gatewayPaymentId: payIdB,
        signature: signCheckoutSignature(orderIdB, payIdB),
      },
    });

    await assert.rejects(
      () =>
        initiateCheckout(db, {
          userId: attendeeC.user.userId,
          rawInput: {
            eventId: paidEv.id,
            quantity: 1,
            attendeeName: "Attendee Gamma",
            showAvatarOnTicket: false,
          },
        }),
      /Spots filled up|not currently open|Not enough spots/i,
    );

    // 5. QR Check-in + Duplicate QR scan rejection for Attendee Alpha
    const detailA = await getBookingDetailForUser(
      db,
      attendeeA.user.userId,
      checkoutA.bookingId,
    );
    assert.ok(detailA);
    assert.equal(detailA.tickets.length, 1);

    const scan1 = await verifyAndCheckInTicket(db, {
      actorUserId: host.user.userId,
      organizerId: verifiedOrg.id,
      isAdmin: false,
      eventId: paidEv.id,
      rawInput: { token: detailA.tickets[0]!.qrToken, method: "qr" },
    });
    assert.equal(scan1.ok, true);
    assert.equal(scan1.outcome, "checked_in");

    const scan2 = await verifyAndCheckInTicket(db, {
      actorUserId: host.user.userId,
      organizerId: verifiedOrg.id,
      isAdmin: false,
      eventId: paidEv.id,
      rawInput: { token: detailA.tickets[0]!.qrToken, method: "qr" },
    });
    assert.equal(scan2.ok, false);
    assert.equal(scan2.httpStatus, 409);
    assert.equal(scan2.outcome, "already_checked_in");

    // 6. Attendee Beta cancels 24h+ ahead -> full refund & reopens capacity -> Gamma books
    await cancelBooking(db, {
      actorUserId: attendeeB.user.userId,
      isAdmin: false,
      bookingId: checkoutB.bookingId,
      rawInput: { reason: "Schedule conflict" },
    });

    const [betaRefund] = await db
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.bookingId, checkoutB.bookingId));
    assert.ok(betaRefund);
    assert.equal(betaRefund.amountInr, 400);
    assert.equal(betaRefund.policyTier, "full_24h");
    await settleSandboxRefundViaGatewayWebhook(db, {
      actorUserId: adminUserId,
      refundId: betaRefund.id,
      outcome: "completed",
    });

    // Gamma now books the reopened seat
    const checkoutC = await initiateCheckout(db, {
      userId: attendeeC.user.userId,
      rawInput: {
        eventId: paidEv.id,
        quantity: 1,
        attendeeName: "Attendee Gamma",
        showAvatarOnTicket: false,
      },
    });
    const payIdC = `pay_pilot_${Date.now()}_c`;
    const orderIdC = checkoutC.paymentOrder!.gatewayOrderId;
    await verifyCheckoutPayment(db, {
      actorUserId: attendeeC.user.userId,
      rawInput: {
        bookingId: checkoutC.bookingId,
        gatewayOrderId: orderIdC,
        gatewayPaymentId: payIdC,
        signature: signCheckoutSignature(orderIdC, payIdC),
      },
    });

    // 7. Organiser reschedules -> Attendee Gamma receives update notification
    await updateOrganizerEvent(db, {
      actorUserId: host.user.userId,
      organizerId: verifiedOrg.id,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: paidEv.id,
      rawInput: {
        title: "Benz Circle Twilight Pickleball Mixer",
        summary: "Evening doubles mixer under floodlights at Benz Circle.",
        description:
          "Verified pilot session with paddles, court lighting, and QR digital entry.",
        categoryId: sportsCat.id,
        eventType: "sports_slot",
        startAt: new Date(Date.now() + 75 * 3_600_000).toISOString(),
        endAt: new Date(Date.now() + 77 * 3_600_000).toISOString(),
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        venueName: "Benz Circle Court B",
        address: "MG Road Service Lane, Benz Circle, Vijayawada 520010",
        indoorOutdoor: "outdoor",
        priceMode: "paid",
        priceAmountInr: 400,
        capacity: 2,
        capacityReliable: true,
        availabilityMode: "instant",
        cancellationPolicy: "Full refund 24h+ before start; 100% if organiser cancels.",
        supportContact: "+91 98480 22334",
        posterUrl:
          "https://ndzsxpmvtmpnzktajkys.supabase.co/storage/v1/object/public/posters/pilot-test-poster.jpg",
        targetStatus: "published",
      },
    });

    const gammaNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientUserId, attendeeC.user.userId));
    assert.ok(
      gammaNotifs.some((n) => n.type === "event_updated"),
      "Attendee should receive event_updated notification after reschedule",
    );

    // 8. Second free event to test organiser cancel on BOTH free + paid bookings
    const freeEv = await createOrganizerEvent(db, {
      actorUserId: host.user.userId,
      organizer: verifiedOrg,
      isAdmin: false,
      rawInput: {
        title: "Krishna Riverfront Community Meetup",
        summary: "Free twilight walk & community circle near Prakasam Barrage.",
        description: "Casual local gathering for Vijayawada runners & creatives.",
        categoryId: sportsCat.id,
        eventType: "meetup",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        venueName: "Prakasam Promenade",
        address: "Prakasam Barrage Promenade, Vijayawada 520001",
        indoorOutdoor: "outdoor",
        priceMode: "free",
        capacity: 10,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    const freeBookingB = await createBooking(db, {
      userId: attendeeB.user.userId,
      rawInput: { eventId: freeEv.id, quantity: 1 },
    });
    assert.equal(freeBookingB.status, "confirmed");

    // Organiser cancels Paid Event -> Gamma (paid, NOT checked in) gets auto-refunded!
    // Alpha had a checked-in ticket -> booking cancelled without auto-refund override (audited), passes voided cleanly.
    await transitionOrganizerEventStatus(db, {
      actorUserId: host.user.userId,
      organizerId: verifiedOrg.id,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: paidEv.id,
      rawInput: {
        status: "cancelled",
        cancellationReason: "Heavy rain forecast on court",
      },
    });

    const [gammaRefund] = await db
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.bookingId, checkoutC.bookingId));
    assert.ok(gammaRefund, "Organiser cancel MUST initiate refund for paid attendee Gamma");
    assert.equal(gammaRefund.amountInr, 400);
    assert.equal(gammaRefund.policyTier, "organiser_cancelled_full");

    // Organiser cancels Free Event -> Beta booking cancelled & registeredCount = 0
    await transitionOrganizerEventStatus(db, {
      actorUserId: host.user.userId,
      organizerId: verifiedOrg.id,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: freeEv.id,
      rawInput: {
        status: "cancelled",
        cancellationReason: "Rescheduling to next weekend",
      },
    });
    const [cancelledFreeBooking] = await db
      .select({ status: bookings.status })
      .from(bookings)
      .where(eq(bookings.id, freeBookingB.bookingId));
    assert.equal(cancelledFreeBooking.status, "cancelled");

    // Sold-out booking block check on cancelled event
    await assert.rejects(
      () =>
        createBooking(db, {
          userId: attendeeC.user.userId,
          rawInput: { eventId: freeEv.id, quantity: 1 },
        }),
      (e: unknown) => e instanceof BookingError && e.statusCode === 409,
    );

    // 9. Verify Phase 7 Pilot Funnel Analytics reflects true DB counts cleanly
    const analytics = await getGrowthAnalyticsDashboard(db);
    assert.equal(analytics.pilotFunnel.listingViewsCount, 2);
    assert.equal(analytics.pilotFunnel.viewsFromSearchCount, 1);
    assert.equal(analytics.pilotFunnel.paymentsCapturedCount, 3);
    assert.equal(analytics.pilotFunnel.paymentsFailedCount, 1);
    assert.equal(analytics.pilotFunnel.refundsCount, 2);
    assert.equal(analytics.pilotFunnel.refundedAmountInr, 800);
    assert.equal(analytics.pilotFunnel.ticketsCheckedInCount, 1);

    const checkins = await db
      .select({ outcome: ticketCheckins.outcome })
      .from(ticketCheckins)
      .where(eq(ticketCheckins.eventId, paidEv.id));
    assert.ok(checkins.some((c) => c.outcome === "checked_in"));
    assert.ok(checkins.some((c) => c.outcome === "already_checked_in"));
  });
});
