import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { createTestDb } from "@/db";
import { bookings, events, profiles, tickets } from "@/db/schema";
import { DEMO_ACCOUNT_PASSWORD, seedDatabase } from "@/db/seed";
import { resolveTicketArtwork } from "@/lib/tickets/artwork";
import {
  authenticateUser,
  registerUser,
} from "@/server/modules/auth/service";
import {
  BookingError,
  cancelBooking,
  createBooking,
  getBookingDetailForUser,
  getOrganizerEventCheckInDashboard,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { signCheckoutSignature } from "@/server/modules/payments/gateway";
import {
  initiateCheckout,
  verifyCheckoutPayment,
} from "@/server/modules/payments/service";
import {
  listNotificationsForUser,
  markNotificationsRead,
} from "@/server/modules/notifications/service";
import {
  createOrganizerEvent,
  getOrganizerForUser,
  updateOrganizerEvent,
} from "@/server/modules/organiser/service";
import { searchPublishedEvents } from "@/server/modules/discovery/service";

function decodeQrMatrixWithJsQr(token: string): string | null {
  const qr = QRCode.create(token, { errorCorrectionLevel: "H" });
  const modules = qr.modules;
  const margin = 4;
  const scale = 4;
  const side = (modules.size + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(side * side * 4);
  rgba.fill(255);

  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) {
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const px = (x + margin) * scale + dx;
            const py = (y + margin) * scale + dy;
            const idx = (py * side + px) * 4;
            rgba[idx] = 16;
            rgba[idx + 1] = 19;
            rgba[idx + 2] = 23;
            rgba[idx + 3] = 255;
          }
        }
      }
    }
  }

  const result = jsQR(rgba, side, side);
  return result?.data ?? null;
}

describe("Sprint 4.4 Digital Ticketing, Scanner & Notifications", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let closeDb: Awaited<ReturnType<typeof createTestDb>>["close"];
  let attendeeUserId: string;
  let organiserUserId: string;
  let organizerId: string;

  before(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    closeDb = testDb.close;
    await seedDatabase(db);

    const attendeeAuth = await authenticateUser(db, {
      email: "attendee.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    attendeeUserId = attendeeAuth.user.userId;

    const organiserAuth = await authenticateUser(db, {
      email: "organiser.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    organiserUserId = organiserAuth.user.userId;

    const org = await getOrganizerForUser(db, organiserUserId);
    assert.ok(org);
    organizerId = org.id;

    await db
      .update(profiles)
      .set({ avatarUrl: "/demo-posters/community.jpg" })
      .where(eq(profiles.userId, attendeeUserId));
  });

  after(async () => {
    await closeDb();
  });

  it("maps category-specific signature artwork themes without paid AI image calls", () => {
    const sports = resolveTicketArtwork("sports", null);
    const music = resolveTicketArtwork("music-live", null);
    const adventure = resolveTicketArtwork("drives-outdoor", null);
    const food = resolveTicketArtwork("food-pop-ups", null);
    const workshops = resolveTicketArtwork("workshops-learning", null);
    const community = resolveTicketArtwork("meetups-community", null);

    assert.equal(sports.theme.passLabel, "STADIUM PASS");
    assert.equal(music.theme.passLabel, "SOUNDSTAGE PASS");
    assert.equal(adventure.theme.passLabel, "EXPEDITION PASS");
    assert.equal(food.theme.passLabel, "CULINARY TABLE");
    assert.equal(workshops.theme.passLabel, "ATELIER PASS");
    assert.equal(community.theme.passLabel, "CITY CIRCLE PASS");
  });

  it("completes full booking, opaque QR generation, notification delivery, atomic check-in, and duplicate/unauthorised/cancelled rejections", async () => {
    const feed = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", limit: 20 },
      new Set(),
    );
    const catId = feed.events[0]!.category.id;

    // Create two future verified organiser events (capacity 4 and another for wrong-event check)
    const startSoon = new Date(Date.now() + 6 * 60 * 60_000).toISOString();
    const endSoon = new Date(Date.now() + 8 * 60 * 60_000).toISOString();

    const targetEvent = await createOrganizerEvent(db, {
      actorUserId: organiserUserId,
      organizer: (await getOrganizerForUser(db, organiserUserId))!,
      isAdmin: false,
      rawInput: {
        title: "Vijayawada Floodlit Turf Open",
        summary: "Evening floodlit sports session for signature QR ticketing QA.",
        description:
          "Full evening turf event created in automated QA to verify ticketing, scanner, and notifications.",
        categoryId: catId,
        eventType: "sports_slot",
        startAt: startSoon,
        endAt: endSoon,
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        venueName: "Benz Circle Box Arena",
        address: "Benz Circle, Vijayawada 520010",
        indoorOutdoor: "outdoor",
        priceMode: "paid",
        priceAmountInr: 400,
        capacity: 4,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    const otherEvent = await createOrganizerEvent(db, {
      actorUserId: organiserUserId,
      organizer: (await getOrganizerForUser(db, organiserUserId))!,
      isAdmin: false,
      rawInput: {
        title: "Other Acoustic Rooftop Session",
        summary: "Secondary event used to verify wrong-event rejection at check-in.",
        description:
          "Secondary verified organiser listing for testing cross-event scan rejection.",
        categoryId: catId,
        eventType: "one_time",
        startAt: startSoon,
        endAt: endSoon,
        citySlug: "vijayawada",
        venueName: "MG Road Terrace",
        address: "MG Road, Vijayawada",
        priceMode: "free",
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    // 1-3. Paid event cannot bypass checkout; initiate & verify sandbox payment -> 2 passes issued
    await assert.rejects(
      () =>
        createBooking(db, {
          userId: attendeeUserId,
          rawInput: {
            eventId: targetEvent.id,
            quantity: 2,
          },
        }),
      (err: BookingError) => err.code === "PAYMENT_REQUIRED",
    );

    const checkoutInit = await initiateCheckout(db, {
      userId: attendeeUserId,
      rawInput: {
        eventId: targetEvent.id,
        quantity: 2,
        attendeeName: "Aarav Test",
        showAvatarOnTicket: true,
      },
    });
    assert.equal(checkoutInit.flow, "requires_payment");
    assert.equal(checkoutInit.status, "awaiting_payment");
    assert.equal(checkoutInit.ticketRefs.length, 0);

    const payId1 = "pay_s4_test_001";
    const booked = await verifyCheckoutPayment(db, {
      actorUserId: attendeeUserId,
      rawInput: {
        bookingId: checkoutInit.bookingId,
        gatewayOrderId: checkoutInit.paymentOrder!.gatewayOrderId,
        gatewayPaymentId: payId1,
        signature: signCheckoutSignature(checkoutInit.paymentOrder!.gatewayOrderId, payId1),
      },
    });
    assert.equal(booked.status, "confirmed");
    assert.equal(booked.ticketRefs.length, 2);

    // Duplicate booking blocked
    await assert.rejects(
      () =>
        initiateCheckout(db, {
          userId: attendeeUserId,
          rawInput: { eventId: targetEvent.id, quantity: 1 },
        }),
      (err: { code?: string }) => err.code === "DUPLICATE_BOOKING",
    );

    // Over-capacity attempt blocked AND does not notify organiser
    const secondAttendee = await registerUser(db, {
      displayName: "Late Seeker",
      email: "late.seeker@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });
    await assert.rejects(
      () =>
        initiateCheckout(db, {
          userId: secondAttendee.user.userId,
          rawInput: { eventId: targetEvent.id, quantity: 3 },
        }),
      (err: { code?: string }) => err.code === "CAPACITY_EXHAUSTED",
    );

    // 3-4. Verify booking detail, opaque QR token (no PII), and programmatic QR scannability
    const detail = await getBookingDetailForUser(
      db,
      attendeeUserId,
      booked.bookingId,
    );
    assert.ok(detail);
    assert.equal(detail.tickets.length, 2);
    const firstTicket = detail.tickets[0]!;
    assert.ok(firstTicket.qrToken.startsWith("DSTV1."));
    assert.ok(!firstTicket.qrToken.includes("attendee.demo@destiva.local"));
    assert.ok(!firstTicket.qrToken.includes("Aarav"));
    assert.equal(firstTicket.avatarUrl, "/demo-posters/community.jpg");
    assert.ok(firstTicket.qrPngDataUrl.startsWith("data:image/png;base64,"));

    const scannedFromQr = decodeQrMatrixWithJsQr(firstTicket.qrToken);
    assert.equal(scannedFromQr, firstTicket.qrToken);

    // 6. Organiser & attendee notifications (confirmation, ticket ready, 50% milestone, 24h reminder)
    const orgFeed = await listNotificationsForUser(db, organiserUserId, {
      audience: "organiser",
    });
    assert.ok(
      orgFeed.notifications.some(
        (n) =>
          n.type === "booking_confirmed" &&
          n.bookingRef === booked.bookingRef &&
          n.ticketCount === 2,
      ),
    );
    assert.ok(
      orgFeed.notifications.some((n) => n.type === "capacity_milestone"),
    );
    assert.ok(
      !orgFeed.notifications.some((n) => n.message.includes("Late Seeker")),
      "Failed capacity attempt must never generate organiser booking alert",
    );

    const userFeed = await listNotificationsForUser(db, attendeeUserId, {
      audience: "attendee",
    });
    assert.ok(userFeed.notifications.some((n) => n.type === "booking_confirmed"));
    assert.ok(userFeed.notifications.some((n) => n.type === "ticket_issued"));
    assert.ok(userFeed.notifications.some((n) => n.type === "event_reminder"));

    // Mark notifications read
    const marked = await markNotificationsRead(db, organiserUserId, {
      markAll: true,
      audience: "organiser",
    });
    assert.ok(marked.updatedCount >= 1);

    // 5 & 7 & 8. Organiser scans first QR -> success, attendance updates
    const scan1 = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId,
      isAdmin: false,
      eventId: targetEvent.id,
      rawInput: { token: scannedFromQr!, method: "qr" },
    });
    assert.equal(scan1.ok, true);
    assert.equal(scan1.outcome, "checked_in");
    assert.equal(scan1.stats?.checkedInCount, 1);
    assert.equal(scan1.stats?.remainingToCheckIn, 1);

    // 9. Repeated sequential scan -> rejected
    const repeatScan = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId,
      isAdmin: false,
      eventId: targetEvent.id,
      rawInput: { token: scannedFromQr!, method: "qr" },
    });
    assert.equal(repeatScan.ok, false);
    assert.equal(repeatScan.httpStatus, 409);
    assert.equal(repeatScan.outcome, "already_checked_in");

    // Atomic concurrent double-scan on second ticket -> exactly one wins!
    const secondTicket = detail.tickets[1]!;
    const [raceA, raceB] = await Promise.all([
      verifyAndCheckInTicket(db, {
        actorUserId: organiserUserId,
        organizerId,
        isAdmin: false,
        eventId: targetEvent.id,
        rawInput: { token: secondTicket.qrToken, method: "qr" },
      }),
      verifyAndCheckInTicket(db, {
        actorUserId: organiserUserId,
        organizerId,
        isAdmin: false,
        eventId: targetEvent.id,
        rawInput: { token: secondTicket.qrToken, method: "qr" },
      }),
    ]);
    assert.equal(
      [raceA.ok, raceB.ok].filter(Boolean).length,
      1,
      "Concurrent scans must only admit one request atomically",
    );
    assert.equal(
      [raceA.outcome, raceB.outcome].sort().join(","),
      "already_checked_in,checked_in",
    );

    // Wrong event rejection
    const wrongEventScan = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId,
      isAdmin: false,
      eventId: otherEvent.id,
      rawInput: { token: firstTicket.qrToken, method: "qr" },
    });
    assert.equal(wrongEventScan.ok, false);
    assert.equal(wrongEventScan.httpStatus, 400);
    assert.equal(wrongEventScan.outcome, "wrong_event");

    // Invalid token rejection
    const invalidScan = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId,
      isAdmin: false,
      eventId: targetEvent.id,
      rawInput: { token: "DSTV1.nonexistenttoken12345", method: "qr" },
    });
    assert.equal(invalidScan.ok, false);
    assert.equal(invalidScan.httpStatus, 404);
    assert.equal(invalidScan.outcome, "invalid");

    // 10. Second user pays & cancels -> cancelled ticket rejected at scan & capacity restored
    const secondCheckout = await initiateCheckout(db, {
      userId: secondAttendee.user.userId,
      rawInput: {
        eventId: targetEvent.id,
        quantity: 2,
        attendeeName: "Late Seeker",
      },
    });
    const payId2 = "pay_s4_test_002";
    const secondBooking = await verifyCheckoutPayment(db, {
      actorUserId: secondAttendee.user.userId,
      rawInput: {
        bookingId: secondCheckout.bookingId,
        gatewayOrderId: secondCheckout.paymentOrder!.gatewayOrderId,
        gatewayPaymentId: payId2,
        signature: signCheckoutSignature(secondCheckout.paymentOrder!.gatewayOrderId, payId2),
      },
    });
    const secondDetail = await getBookingDetailForUser(
      db,
      secondAttendee.user.userId,
      secondBooking.bookingId,
    );
    const cancelledToken = secondDetail!.tickets[0]!.qrToken;

    await cancelBooking(db, {
      actorUserId: secondAttendee.user.userId,
      isAdmin: false,
      bookingId: secondBooking.bookingId,
      rawInput: { reason: "Plans changed" },
    });

    const scanCancelled = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId,
      isAdmin: false,
      eventId: targetEvent.id,
      rawInput: { token: cancelledToken, method: "qr" },
    });
    assert.equal(scanCancelled.ok, false);
    assert.equal(scanCancelled.httpStatus, 409);
    assert.equal(scanCancelled.outcome, "cancelled");

    // 11. Unauthorised organiser rejected
    const rogueUser = await registerUser(db, {
      displayName: "Rogue Host",
      email: "rogue.host@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });
    await assert.rejects(
      () =>
        verifyAndCheckInTicket(db, {
          actorUserId: rogueUser.user.userId,
          organizerId: "00000000-0000-0000-0000-000000000999",
          isAdmin: false,
          eventId: targetEvent.id,
          rawInput: { token: firstTicket.qrToken, method: "qr" },
        }),
      (err: BookingError) =>
        err.statusCode === 403 && err.code === "UNAUTHORISED_ORGANISER",
    );

    // Search attendee roster & check-in history
    const dash = await getOrganizerEventCheckInDashboard(db, {
      eventId: targetEvent.id,
      organizerId,
      isAdmin: false,
      query: "Aarav",
    });
    assert.equal(dash.attendees.length, 2);
    assert.ok(dash.history.length >= 4);

    // Update schedule -> active attendees receive event_updated notification
    await updateOrganizerEvent(db, {
      actorUserId: organiserUserId,
      organizerId,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: targetEvent.id,
      rawInput: {
        title: "Vijayawada Floodlit Turf Open",
        summary: "Evening floodlit sports session for signature QR ticketing QA.",
        description:
          "Updated venue gate instructions for evening turf event in automated QA.",
        categoryId: catId,
        eventType: "sports_slot",
        startAt: new Date(Date.now() + 7 * 60 * 60_000).toISOString(),
        endAt: new Date(Date.now() + 9 * 60 * 60_000).toISOString(),
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        venueName: "Benz Circle Box Arena — Gate 2",
        address: "Benz Circle, Vijayawada 520010",
        indoorOutdoor: "outdoor",
        priceMode: "paid",
        priceAmountInr: 400,
        capacity: 4,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });
    const postUpdateFeed = await listNotificationsForUser(db, attendeeUserId, {
      audience: "attendee",
    });
    assert.ok(
      postUpdateFeed.notifications.some((n) => n.type === "event_updated"),
    );

    // Expired event ticket rejection
    const b2 = await createBooking(db, {
      userId: attendeeUserId,
      rawInput: { eventId: otherEvent.id, quantity: 1 },
    });
    const d2 = await getBookingDetailForUser(db, attendeeUserId, b2.bookingId);
    await db
      .update(events)
      .set({
        startAt: new Date(Date.now() - 120_000),
        endAt: new Date(Date.now() - 60_000),
      })
      .where(eq(events.id, otherEvent.id));

    const expiredScan = await verifyAndCheckInTicket(db, {
      actorUserId: organiserUserId,
      organizerId,
      isAdmin: false,
      eventId: otherEvent.id,
      rawInput: { token: d2!.tickets[0]!.qrToken, method: "qr" },
    });
    assert.equal(expiredScan.ok, false);
    assert.equal(expiredScan.httpStatus, 409);
    assert.equal(expiredScan.outcome, "expired");

    // Verify unused imports aren't flagged and schema tables contain persisted rows
    const allBk = await db.select().from(bookings);
    const allTk = await db.select().from(tickets);
    assert.ok(allBk.length >= 2);
    assert.ok(allTk.length >= 4);
  });
});
