import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createTestDb } from "@/db";
import { DEMO_ACCOUNT_PASSWORD, seedDatabase } from "@/db/seed";
import { authenticateUser, registerUser } from "@/server/modules/auth/service";
import {
  cancelBooking,
  createBooking,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import {
  listAdminModerationWorkspace,
  moderateEventListing,
  resolveModerationReport,
  reviewEntityVerification,
  submitModerationReport,
} from "@/server/modules/moderation/service";
import { listNotificationsForUser } from "@/server/modules/notifications/service";
import {
  computeOrganizerProfileCompleteness,
  createOrganizerEvent,
  getOrganizerCommandInsights,
  getOrganizerForUser,
} from "@/server/modules/organiser/service";
import {
  cancelVenueReservation,
  createVenueReservation,
  createVenueSlotBlock,
  deleteVenueSlotBlock,
  formatIstDate,
  getFacilityDaySchedule,
  getVenueAnalytics,
  listVenuesForOwner,
  upsertVenueFacility,
  upsertVenueProfile,
  VenueError,
} from "@/server/modules/venues/service";

describe("Sprint 4.5 Organiser & Venue Operations Command Centre", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let closeDb: Awaited<ReturnType<typeof createTestDb>>["close"];
  let attendeeId: string;
  let organiserId: string;
  let venueUserId: string;
  let adminUserId: string;

  before(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    closeDb = testDb.close;
    await seedDatabase(db);

    attendeeId = (
      await authenticateUser(db, {
        email: "attendee.demo@destiva.local",
        password: DEMO_ACCOUNT_PASSWORD,
      })
    ).user.userId;

    organiserId = (
      await authenticateUser(db, {
        email: "organiser.demo@destiva.local",
        password: DEMO_ACCOUNT_PASSWORD,
      })
    ).user.userId;

    venueUserId = (
      await authenticateUser(db, {
        email: "venue.demo@destiva.local",
        password: DEMO_ACCOUNT_PASSWORD,
      })
    ).user.userId;

    adminUserId = (
      await authenticateUser(db, {
        email: "admin.demo@destiva.local",
        password: DEMO_ACCOUNT_PASSWORD,
      })
    ).user.userId;
  });

  after(async () => {
    await closeDb();
  });

  it("manages venue facilities, prevents concurrent double-bookings, handles closure blocks, and computes honest analytics", async () => {
    const ownedVenues = await listVenuesForOwner(db, venueUserId);
    assert.ok(ownedVenues.length >= 2, "Demo venue user should own seeded venues");
    const boxTurf = ownedVenues.find((v) => v.slug === "demo-benz-circle-box-turf")!;
    assert.ok(boxTurf.facilities.length >= 2);

    // New venue onboarding always starts submitted (never auto-verified)
    const freshUser = await registerUser(db, {
      displayName: "New Turf Owner",
      email: "newturf@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });

    const createdVenue = await upsertVenueProfile(db, {
      actorUserId: freshUser.user.userId,
      isAdmin: false,
      rawInput: {
        name: "Gollapudi Padel Club",
        description: "Brand new outdoor padel and futsal arena in Gollapudi.",
        address: "NH-65 Service Road, Gollapudi, Vijayawada",
        citySlug: "vijayawada",
        localitySlug: "bhavanipuram",
        contactEmail: "desk@gollapudipadel.in",
        contactPhone: "+91 9848011223",
        amenities: ["Floodlights", "Parking"],
        operatingHours: {
          open: "06:00",
          close: "22:00",
          days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        },
        cancellationPolicy: "Cancel up to 2 hours ahead.",
      },
    });
    assert.equal(createdVenue.verificationStatus, "submitted");

    // Cross-owner facility mutation blocked (403)
    await assert.rejects(
      () =>
        upsertVenueFacility(db, {
          actorUserId: freshUser.user.userId,
          isAdmin: false,
          rawInput: {
            venueId: boxTurf.id,
            name: "Unauthorized Court",
            sportOrActivity: "Tennis",
            openTime: "07:00",
            closeTime: "21:00",
          },
        }),
      (err: VenueError) => err.statusCode === 403,
    );

    const newFacility = await upsertVenueFacility(db, {
      actorUserId: freshUser.user.userId,
      isAdmin: false,
      rawInput: {
        venueId: createdVenue.id,
        name: "Padel Court 1",
        sportOrActivity: "Padel",
        surfaceType: "Blue synthetic grass",
        slotDurationMinutes: 60,
        pricePerSlotInr: 900,
        capacityPerSlot: 4,
        openTime: "06:00",
        closeTime: "22:00",
        isActive: true,
      },
    });

    const tomorrowIst = formatIstDate(new Date(Date.now() + 24 * 60 * 60_000));

    // Outside operating hours rejected
    await assert.rejects(
      () =>
        createVenueReservation(db, {
          actorUserId: attendeeId,
          actorDisplayName: "Attendee",
          isAdmin: false,
          rawInput: {
            facilityId: newFacility.id,
            slotDate: tomorrowIst,
            startTime: "05:00",
            endTime: "06:00",
            source: "online",
          },
        }),
      (err: VenueError) => err.code === "OUTSIDE_OPERATING_HOURS",
    );

    // Concurrent online bookings on exact same slot -> only ONE succeeds!
    const [rA, rB] = await Promise.allSettled([
      createVenueReservation(db, {
        actorUserId: attendeeId,
        actorDisplayName: "Aarav Online",
        isAdmin: false,
        rawInput: {
          facilityId: newFacility.id,
          slotDate: tomorrowIst,
          startTime: "18:00",
          endTime: "19:00",
          source: "online",
        },
      }),
      createVenueReservation(db, {
        actorUserId: organiserId,
        actorDisplayName: "Meera Overlap",
        isAdmin: false,
        rawInput: {
          facilityId: newFacility.id,
          slotDate: tomorrowIst,
          startTime: "18:00",
          endTime: "19:00",
          source: "online",
        },
      }),
    ]);

    const fulfilled = [rA, rB].filter((r) => r.status === "fulfilled");
    const rejected = [rA, rB].filter((r) => r.status === "rejected");
    assert.equal(fulfilled.length, 1, "Only one concurrent slot booking may succeed");
    assert.equal(rejected.length, 1);

    const wonRes = fulfilled[0]!.value;

    // Blocking an already-reserved slot rejected (RESERVATION_CONFLICT)
    await assert.rejects(
      () =>
        createVenueSlotBlock(db, {
          actorUserId: freshUser.user.userId,
          isAdmin: false,
          rawInput: {
            venueId: createdVenue.id,
            facilityId: newFacility.id,
            slotDate: tomorrowIst,
            startTime: "18:00",
            endTime: "19:00",
            reason: "maintenance",
          },
        }),
      (err: VenueError) => err.code === "RESERVATION_CONFLICT",
    );

    // Block an open slot -> online booking fails cleanly -> unblock restores
    const block = await createVenueSlotBlock(db, {
      actorUserId: freshUser.user.userId,
      isAdmin: false,
      rawInput: {
        venueId: createdVenue.id,
        facilityId: newFacility.id,
        slotDate: tomorrowIst,
        startTime: "19:00",
        endTime: "20:00",
        reason: "temporary_closure",
      },
    });

    await assert.rejects(
      () =>
        createVenueReservation(db, {
          actorUserId: attendeeId,
          actorDisplayName: "Attendee",
          isAdmin: false,
          rawInput: {
            facilityId: newFacility.id,
            slotDate: tomorrowIst,
            startTime: "19:00",
            endTime: "20:00",
            source: "online",
          },
        }),
      (err: VenueError) => err.code === "SLOT_BLOCKED",
    );

    // Schedule view hides customer PII for public callers, shows for venue owner
    const publicSched = await getFacilityDaySchedule(db, {
      facilityId: newFacility.id,
      slotDate: tomorrowIst,
      includePrivateDetails: false,
    });
    const public18 = publicSched.find((s) => s.startTime === "18:00");
    assert.equal(public18?.status, "reserved");
    assert.equal(public18?.customerName, undefined);

    await deleteVenueSlotBlock(db, {
      actorUserId: freshUser.user.userId,
      isAdmin: false,
      blockId: block.blockId,
    });

    // Walk-in by non-owner rejected
    await assert.rejects(
      () =>
        createVenueReservation(db, {
          actorUserId: attendeeId,
          actorDisplayName: "Unauthorized",
          isAdmin: false,
          rawInput: {
            facilityId: newFacility.id,
            slotDate: tomorrowIst,
            startTime: "19:00",
            endTime: "20:00",
            customerName: "Walk In Guest",
            source: "walk_in",
          },
        }),
      (err: VenueError) => err.statusCode === 403,
    );

    // Walk-in by owner succeeds & cancellation releases slot
    await createVenueReservation(db, {
      actorUserId: freshUser.user.userId,
      actorDisplayName: "Owner",
      isAdmin: false,
      rawInput: {
        facilityId: newFacility.id,
        slotDate: tomorrowIst,
        startTime: "20:00",
        endTime: "21:00",
        customerName: "Walk-in Squad",
        source: "walk_in",
      },
    });

    await cancelVenueReservation(db, {
      actorUserId: freshUser.user.userId,
      isAdmin: false,
      reservationId: wonRes.reservationId,
      reason: "Rescheduled",
    });

    const analytics = await getVenueAnalytics(db, [createdVenue.id]);
    assert.equal(analytics.totalFacilities, 1);
    assert.equal(analytics.totalConfirmedReservations, 1);
    assert.equal(analytics.realConfirmedReservations, 1);
    assert.equal(analytics.demoConfirmedReservations, 0);
    assert.equal(analytics.cancelledReservations, 1);
    assert.equal(analytics.walkInCount, 1);
    assert.equal(analytics.settledRevenueInr, 0, "Never fabricate online revenue for pay-at-venue/walk-in");
    assert.ok(analytics.popularTimeSlots.length >= 1);
  });

  it("computes organiser command insights, profile completeness, registration deadlines, and admin verification/moderation workflows", async () => {
    const orgProfile = await getOrganizerForUser(db, organiserId);
    assert.ok(orgProfile);
    const completeness = computeOrganizerProfileCompleteness(orgProfile);
    assert.ok(completeness.percent > 0 && completeness.percent <= 100);

    const feed = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", limit: 5 },
      new Set(),
    );
    const catId = feed.events[0]!.category.id;

    const start = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const regClose = new Date(Date.now() + 2 * 86_400_000 - 3600_000).toISOString();
    const end = new Date(Date.now() + 2 * 86_400_000 + 7200_000).toISOString();

    // Create submitted/pending_review event + published event
    const pendingEv = await createOrganizerEvent(db, {
      actorUserId: organiserId,
      organizer: orgProfile,
      isAdmin: false,
      rawInput: {
        title: "Pending Community Acoustic Circle",
        summary: "Community evening submitted for moderation approval check.",
        description:
          "Acoustic circle submitted cleanly with cancellation policy and registration closing deadline.",
        categoryId: catId,
        eventType: "meetup",
        startAt: start,
        endAt: end,
        registrationCloseAt: regClose,
        citySlug: "vijayawada",
        venueName: "MG Road Terrace",
        address: "MG Road, Vijayawada 520010",
        priceMode: "free",
        capacity: 10,
        capacityReliable: true,
        availabilityMode: "instant",
        cancellationPolicy: "Cancel anytime up to 2 hours before start.",
        targetStatus: "pending_review",
      },
    });
    assert.equal(pendingEv.status, "pending_review");

    // Admin approves pending listing -> becomes published & notifies organiser
    const modResult = await moderateEventListing(db, {
      actorUserId: adminUserId,
      rawInput: {
        eventId: pendingEv.id,
        decision: "approve",
        note: "Approved during Sprint 4.5 moderation QA.",
      },
    });
    assert.equal(modResult.status, "published");

    // Attendee books 1 pass & checks in -> insights reflect 100% real check-in & zero fake revenue
    const booked = await createBooking(db, {
      userId: attendeeId,
      rawInput: { eventId: pendingEv.id, quantity: 1 },
    });
    await verifyAndCheckInTicket(db, {
      actorUserId: organiserId,
      organizerId: orgProfile.id,
      isAdmin: false,
      eventId: pendingEv.id,
      rawInput: { ticketRef: booked.ticketRefs[0]!, method: "manual" },
    });

    const orgInsights = await getOrganizerCommandInsights(db, orgProfile.id);
    const evPerf = orgInsights.experiencePerformance.find(
      (p) => p.eventId === pendingEv.id,
    );
    assert.ok(evPerf);
    assert.equal(evPerf.checkedInCount, 1);
    assert.equal(evPerf.attendanceRatePercent, 100);
    assert.equal(evPerf.isDemoContent, false);
    assert.equal(orgInsights.settledRevenueInr, 0);

    // Organiser cancels an attendee booking on another event
    const secondBooking = await createBooking(db, {
      userId: organiserId,
      rawInput: { eventId: pendingEv.id, quantity: 1 },
    });
    await cancelBooking(db, {
      actorUserId: organiserId,
      isAdmin: false,
      bookingId: secondBooking.bookingId,
      rawInput: { reason: "Organiser test release" },
    });

    // Submit report & Admin reviews organiser/report in moderation workspace
    const report = await submitModerationReport(db, {
      reporterUserId: attendeeId,
      rawInput: {
        targetType: "event",
        targetId: pendingEv.id,
        reason: "inaccurate_details",
        details: "Gate number clarification needed.",
      },
    });
    assert.equal(report.status, "open");

    const workspace = await listAdminModerationWorkspace(db);
    const pendingOrg = workspace.organizers.find(
      (o) => o.verificationStatus === "submitted",
    );
    assert.ok(pendingOrg, "Should include submitted organiser in moderation queue");

    const verifiedOrg = await reviewEntityVerification(db, {
      actorUserId: adminUserId,
      rawInput: {
        entityType: "organizer",
        entityId: pendingOrg.id,
        verificationStatus: "verified",
      },
    });
    assert.equal(verifiedOrg.verificationStatus, "verified");

    const resolvedRep = await resolveModerationReport(db, {
      actorUserId: adminUserId,
      rawInput: {
        reportId: report.reportId,
        status: "resolved",
        resolutionNotes: "Verified with organiser.",
      },
    });
    assert.equal(resolvedRep.status, "resolved");

    const orgAlerts = await listNotificationsForUser(db, organiserId, {
      audience: "organiser",
    });
    assert.ok(
      orgAlerts.notifications.some((n) => n.type === "moderation_action"),
    );
  });
});
