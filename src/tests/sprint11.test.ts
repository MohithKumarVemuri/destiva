import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { createTestDb, type AppDatabase } from "@/db";
import { categories, events, notifications, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { registerUser } from "@/server/modules/auth/service";
import {
  BookingError,
  cancelBooking,
  createBooking,
  listBookingsForUser,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import {
  getEventBySlug,
  searchPublishedEvents,
} from "@/server/modules/discovery/service";
import { getGrowthAnalyticsDashboard } from "@/server/modules/growth/analytics";
import { reviewEntityVerification } from "@/server/modules/moderation/service";
import {
  createOrganizerEvent,
  getOrganizerEvents,
  getOrganizerForUser,
  OrganiserError,
  transitionOrganizerEventStatus,
  upsertOrganizerProfile,
} from "@/server/modules/organiser/service";
import {
  getCheckoutPageSummary,
  getOrganizerFinancialLedger,
} from "@/server/modules/payments/ledger";
import {
  authorizeSandboxPaymentForBooking,
  initiateCheckout,
} from "@/server/modules/payments/service";
import { listPublicVenues } from "@/server/modules/venues/service";

describe("Sprint 5.1 — Controlled Vijayawada Pilot & Real Supply Isolation", () => {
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
    await dbHandle.close();
  });

  it("isolates real pilot catalogue from seeded demo listings, enforces verification, and runs full cohort E2E", async () => {
    // Before real supply onboarding, allowDemoContent=false MUST expose zero demo events/venues
    const prePilotEvents = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", limit: 50 },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(prePilotEvents.events.length, 0);

    const prePilotVenues = await listPublicVenues(db, {
      citySlug: "vijayawada",
      allowDemoContent: false,
    });
    assert.equal(prePilotVenues.length, 0);

    // Checkout summary MUST refuse seeded demo listings when allowDemoContent=false
    const blockedDemoCheckout = await getCheckoutPageSummary(db, {
      userId: adminUserId,
      eventSlug: "demo-floodlit-box-cricket-benz-circle",
      allowDemoContent: false,
    });
    assert.equal(blockedDemoCheckout, null);

    // 1. Real Local Organiser Onboarding (starts unverified/submitted)
    const pilotHost = await registerUser(db, {
      displayName: "Suresh RealHost",
      email: "suresh.pilot.cricket@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      localitySlug: "benz-circle",
    });

    const hostRival = await registerUser(db, {
      displayName: "Vikram OtherHost",
      email: "vikram.rival@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

    const onboarded = await upsertOrganizerProfile(db, pilotHost.user.userId, {
      name: "Patamata Pickleball & Cricket Studio",
      contactName: "Suresh Reddy",
      contactEmail: "suresh.pilot.cricket@example.com",
      contactPhone: "+91 98480 11223",
      organizerType: "sports_club",
      citySlug: "vijayawada",
      operatingArea: "Patamata & Benz Circle",
      websiteUrl: "https://instagram.com/patamatacricket",
      description:
        "Genuine Vijayawada pilot sports venue hosting floodlit community games and weekend mixers.",
      acceptPolicy: true,
    });
    assert.equal(onboarded.verificationStatus, "submitted");
    assert.equal(onboarded.isDemoContent, false);

    const [sportsCat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, "sports"))
      .limit(1);
    assert.ok(sportsCat);

    const startAt = new Date(Date.now() + 72 * 3_600_000).toISOString();
    const endAt = new Date(Date.now() + 74 * 3_600_000).toISOString();

    // Unverified host CANNOT publish live before admin approval
    await assert.rejects(
      () =>
        createOrganizerEvent(db, {
          actorUserId: pilotHost.user.userId,
          organizer: onboarded,
          isAdmin: false,
          rawInput: {
            title: "Vijayawada Pilot Twilight Pickleball Open",
            summary: "Real curated twilight doubles session in Patamata.",
            description:
              "Controlled Vijayawada pilot event with certified equipment, lights, and QR check-in.",
            categoryId: sportsCat.id,
            eventType: "sports_slot",
            startAt,
            endAt,
            citySlug: "vijayawada",
            localitySlug: "patamata",
            venueName: "Patamata Court Arena",
            address: "Main Donka Road, Patamata, Vijayawada 520010",
            indoorOutdoor: "outdoor",
            priceMode: "paid",
            priceAmountInr: 400,
            capacity: 2,
            capacityReliable: true,
            availabilityMode: "instant",
            cancellationPolicy: "Full refund 24+ hours before event.",
            supportContact: "+91 98480 11223",
            posterUrl: "/demo-posters/pickleball-mixer.jpg",
            targetStatus: "published",
          },
        }),
      (err: unknown) => err instanceof OrganiserError && err.statusCode === 403,
    );

    // 2. Admin approves organiser verification -> Host publishes curated pilot listing
    const verifiedStatus = await reviewEntityVerification(db, {
      actorUserId: adminUserId,
      rawInput: {
        entityType: "organizer",
        entityId: onboarded.id,
        verificationStatus: "verified",
        note: "Pilot identity, phone, and Patamata facility authority verified.",
      },
    });
    assert.equal(verifiedStatus.verificationStatus, "verified");

    const verifiedOrg = await getOrganizerForUser(db, pilotHost.user.userId);
    assert.ok(verifiedOrg);

    const pilotEvent = await createOrganizerEvent(db, {
      actorUserId: pilotHost.user.userId,
      organizer: verifiedOrg,
      isAdmin: false,
      rawInput: {
        title: "Vijayawada Pilot Twilight Pickleball Open",
        summary: "Real curated twilight doubles session in Patamata.",
        description:
          "Controlled Vijayawada pilot event with certified equipment, lights, and QR check-in.",
        categoryId: sportsCat.id,
        eventType: "sports_slot",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "patamata",
        venueName: "Patamata Court Arena",
        address: "Main Donka Road, Patamata, Vijayawada 520010",
        indoorOutdoor: "outdoor",
        priceMode: "paid",
        priceAmountInr: 400,
        capacity: 2,
        capacityReliable: true,
        availabilityMode: "instant",
        cancellationPolicy: "Full refund 24+ hours before event.",
        supportContact: "+91 98480 11223",
        posterUrl: "/demo-posters/pickleball-mixer.jpg",
        targetStatus: "published",
      },
    });
    assert.equal(pilotEvent.status, "published");

    const [pilotEvDb] = await db
      .select({ isDemoContent: events.isDemoContent })
      .from(events)
      .where(eq(events.id, pilotEvent.id))
      .limit(1);
    assert.equal(pilotEvDb?.isDemoContent, false);

    // Cross-organiser isolation: rival host sees ZERO listings for Suresh's event
    const rivalOrg = await upsertOrganizerProfile(db, hostRival.user.userId, {
      name: "Rival Club",
      contactName: "Vikram",
      contactEmail: "vikram.rival@example.com",
      contactPhone: "+91 98480 22334",
      organizerType: "community",
      citySlug: "vijayawada",
      operatingArea: "Labbipet",
      websiteUrl: "",
      description: "Another organiser testing cross-tenant access isolation cleanly.",
      acceptPolicy: true,
    });
    const rivalEvents = await getOrganizerEvents(db, rivalOrg.id);
    assert.equal(rivalEvents.some((e) => e.id === pilotEvent.id), false);

    // Public pilot discovery with allowDemoContent=false returns ONLY the real pilot listing
    const liveFeed = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", limit: 50 },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(liveFeed.events.length, 1);
    assert.equal(liveFeed.events[0]?.id, pilotEvent.id);

    const detail = await getEventBySlug(db, pilotEvent.slug, new Set(), {
      allowDemoContent: false,
    });
    assert.ok(detail);
    assert.equal(detail.availability.remainingSpots, 2);

    // 3. Real Pilot Cohort Attendee Journey (Discover -> Checkout -> Pay Sandbox -> Pass -> Check-in)
    const cohortA = await registerUser(db, {
      displayName: "Kavya Cohort",
      email: "kavya.cohort1@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      localitySlug: "patamata",
    });

    const checkoutInit = await initiateCheckout(db, {
      userId: cohortA.user.userId,
      rawInput: { eventId: pilotEvent.id, quantity: 1 },
    });
    assert.equal(checkoutInit.flow, "requires_payment");
    assert.ok(checkoutInit.paymentOrder);

    const authzA = await authorizeSandboxPaymentForBooking(db, {
      actorUserId: cohortA.user.userId,
      rawInput: {
        bookingId: checkoutInit.bookingId,
        scenario: "success",
        methodHint: "upi",
      },
    });
    assert.equal(authzA.outcome, "captured");
    if (authzA.outcome !== "captured") {
      throw new Error("Expected captured outcome");
    }
    assert.equal(authzA.verification.status, "confirmed");
    assert.equal(authzA.verification.ticketRefs.length, 1);

    // Rival host MUST NOT be allowed to scan tickets for Suresh's event
    await assert.rejects(
      () =>
        verifyAndCheckInTicket(db, {
          actorUserId: hostRival.user.userId,
          organizerId: rivalOrg.id,
          isAdmin: false,
          eventId: pilotEvent.id,
          rawInput: {
            ticketRef: authzA.verification.ticketRefs[0]!,
            method: "manual",
          },
        }),
      (err: unknown) => err instanceof BookingError && err.statusCode === 403,
    );

    // Legitimate host scans cohort A's pass
    const checkinRes = await verifyAndCheckInTicket(db, {
      actorUserId: pilotHost.user.userId,
      organizerId: verifiedOrg.id,
      isAdmin: false,
      eventId: pilotEvent.id,
      rawInput: {
        ticketRef: authzA.verification.ticketRefs[0]!,
        method: "manual",
      },
    });
    assert.equal(checkinRes.ok, true);
    assert.equal(checkinRes.outcome, "checked_in");

    // Host ledger sees the ₹400 booking cleanly
    const orgFinance = await getOrganizerFinancialLedger(db, verifiedOrg.id);
    assert.equal(orgFinance.summary.grossCapturedInr, 400);

    // Second cohort user books remaining spot -> event hits Sold Out (2/2)
    const cohortB = await registerUser(db, {
      displayName: "Nikhil Cohort",
      email: "nikhil.cohort2@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

    const initB = await initiateCheckout(db, {
      userId: cohortB.user.userId,
      rawInput: { eventId: pilotEvent.id, quantity: 1 },
    });
    const authB = await authorizeSandboxPaymentForBooking(db, {
      actorUserId: cohortB.user.userId,
      rawInput: {
        bookingId: initB.bookingId,
        scenario: "success",
        methodHint: "upi",
      },
    });
    assert.equal(authB.outcome, "captured");

    // Sold-out rejection on 3rd attendee
    const cohortC = await registerUser(db, {
      displayName: "Tara Cohort",
      email: "tara.cohort3@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    await assert.rejects(() =>
      createBooking(db, {
        userId: cohortC.user.userId,
        rawInput: { eventId: pilotEvent.id, quantity: 1 },
      }),
    );

    // 4. Analytics Pilot Isolation Check
    const growthDash = await getGrowthAnalyticsDashboard(db);
    assert.equal(growthDash.pilotSnapshot.pilotLiveEventsCount, 1);
    assert.equal(growthDash.pilotSnapshot.pilotVerifiedOrganisersCount, 1);
    assert.equal(growthDash.pilotSnapshot.pilotConfirmedBookingsCount, 2);
    assert.ok(growthDash.pilotSnapshot.excludedSampleEventsCount >= 8);
    assert.ok(growthDash.pilotSnapshot.excludedDemoUsersCount >= 4);

    const vjaMetric = growthDash.cityMetrics.find((c) => c.slug === "vijayawada");
    assert.ok(vjaMetric);
    assert.equal(vjaMetric.realPublishedEventsCount, 1);
    assert.equal(vjaMetric.realConfirmedBookingsCount, 2);

    // 5. Cohort B cancels before event -> Organiser cancels listing cleanly
    await cancelBooking(db, {
      actorUserId: cohortB.user.userId,
      isAdmin: false,
      bookingId: initB.bookingId,
      rawInput: { reason: "Schedule conflict" },
    });

    const historyB = await listBookingsForUser(db, cohortB.user.userId);
    assert.equal(historyB[0]?.status, "cancelled");

    // Host cancels pilot listing -> Cohort A notified cleanly
    const cancelledEvent = await transitionOrganizerEventStatus(db, {
      actorUserId: pilotHost.user.userId,
      organizerId: verifiedOrg.id,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: pilotEvent.id,
      rawInput: {
        status: "cancelled",
        cancellationReason: "Heavy rain forecast for outdoor court.",
      },
    });
    assert.equal(cancelledEvent.status, "cancelled");

    const notifsA = await db
      .select({ type: notifications.type })
      .from(notifications)
      .where(eq(notifications.recipientUserId, cohortA.user.userId));
    assert.ok(notifsA.some((n) => n.type === "event_cancelled"));
  });
});
