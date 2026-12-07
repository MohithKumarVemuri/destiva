import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createTestDb, type AppDatabase } from "@/db";
import { DEMO_ACCOUNT_PASSWORD, seedDatabase } from "@/db/seed";
import { authenticateUser, registerUser } from "@/server/modules/auth/service";
import { createBooking } from "@/server/modules/bookings/service";
import {
  getEventBySlug,
  getHomeFeedSections,
  getSearchSuggestions,
  searchPublishedEvents,
} from "@/server/modules/discovery/service";
import {
  listAdminModerationWorkspace,
  moderateEventListing,
  reviewEntityVerification,
  submitModerationReport,
} from "@/server/modules/moderation/service";
import {
  createOrganizerEvent,
  evaluateListingQuality,
  getOrganizerForUser,
  OrganiserError,
  upsertOrganizerProfile,
} from "@/server/modules/organiser/service";
import {
  createMarketplaceCategory,
  getActiveCategoryTree,
  getCitiesWithLocalities,
} from "@/server/modules/taxonomy/service";

describe("Sprint 4.7 — Vijayawada Launch Readiness & Marketplace Activation", () => {
  let dbHandle: Awaited<ReturnType<typeof createTestDb>>;
  let db: AppDatabase;

  before(async () => {
    dbHandle = await createTestDb();
    db = dbHandle.db;
    await seedDatabase(db);
  });

  after(async () => {
    await dbHandle.close();
  });

  it("includes Kanuru and core Vijayawada neighbourhoods with honest locality counts and distance-based nearYou", async () => {
    const citiesList = await getCitiesWithLocalities(db, false);
    const vja = citiesList.find((c) => c.slug === "vijayawada");
    assert.ok(vja);

    const slugs = new Set(vja.localities.map((l) => l.slug));
    for (const required of [
      "benz-circle",
      "moghalrajpuram",
      "labbipet",
      "governorpet",
      "patamata",
      "kanuru",
      "poranki",
      "bhavanipuram",
    ]) {
      assert.ok(slugs.has(required), `Missing required locality: ${required}`);
    }

    const feed = await getHomeFeedSections(
      db,
      { citySlug: "vijayawada", localitySlug: "kanuru" },
      { allowDemoContent: true },
    );
    assert.equal(
      feed.localityCounts["kanuru"] ?? 0,
      0,
      "Kanuru count must never be fabricated when 0 listings exist directly inside it",
    );
    assert.ok(
      feed.nearYou.length > 0,
      "nearYou falls back cleanly to distance-sorted Vijayawada neighbours",
    );

    const suggestions = await getSearchSuggestions(db, {
      citySlug: "vijayawada",
      q: "kanu",
      allowDemoContent: true,
    });
    assert.ok(suggestions.localities.some((l) => l.slug === "kanuru"));
  });

  it("enforces popularity from real registrations, duplicate detection, quality scoring, category creation, and organiser/event suspension", async () => {
    const adminAuth = await authenticateUser(db, {
      email: "admin.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    const attendeeAuth = await authenticateUser(db, {
      email: "attendee.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });

    // Dynamic category introduction without schema changes
    const addedCat = await createMarketplaceCategory(db, {
      name: "Board Games & Trivia",
      slug: "board-games-trivia",
      description: "Weekly Vijayawada tabletop strategy and quiz circles.",
      accentToken: "teal",
      iconName: "users",
    });
    assert.equal(addedCat.slug, "board-games-trivia");
    const tree = await getActiveCategoryTree(db);
    assert.ok(tree.some((c) => c.slug === "board-games-trivia"));

    // New local host onboarding strictly starts unverified/submitted (never auto-verified)
    const hostUser = await registerUser(db, {
      displayName: "Kanuru Sports Collective",
      email: "kanuru.host@destiva.local",
      password: "StrongPassword123!",
      citySlug: "vijayawada",
    });
    const org = await upsertOrganizerProfile(db, hostUser.user.userId, {
      name: "Kanuru Sports Collective",
      contactName: "Srinivas",
      contactEmail: "kanuru.host@destiva.local",
      contactPhone: "+91 98480 12345",
      organizerType: "sports_club",
      citySlug: "vijayawada",
      operatingArea: "Kanuru & Auto Nagar",
      websiteUrl: "",
      description: "Community badminton and box cricket organiser in Kanuru.",
      acceptPolicy: true,
    });
    assert.equal(org.verificationStatus, "submitted");

    // Admin verifies host
    await reviewEntityVerification(db, {
      actorUserId: adminAuth.user.userId,
      rawInput: {
        kind: "verify_entity",
        entityType: "organizer",
        entityId: org.id,
        verificationStatus: "verified",
      },
    });
    const verifiedOrg = (await getOrganizerForUser(db, hostUser.user.userId))!;
    assert.equal(verifiedOrg.verificationStatus, "verified");

    const start1 = new Date(Date.now() + 36 * 3_600_000).toISOString();
    const end1 = new Date(Date.now() + 38 * 3_600_000).toISOString();

    // Quality scoring check on incomplete vs complete payload
    const lowQ = evaluateListingQuality({
      address: "Short Rd",
      capacity: null,
      capacityReliable: false,
      priceMode: "free",
      availabilityMode: "instant",
    });
    assert.equal(lowQ.readyForLaunch, false);
    assert.ok(lowQ.scorePercent < 50);

    const created = await createOrganizerEvent(db, {
      actorUserId: hostUser.user.userId,
      organizer: verifiedOrg,
      isAdmin: false,
      rawInput: {
        title: "Kanuru Badminton Sunday Open Ladder",
        summary: "Friendly singles and doubles rotation ladder in Kanuru.",
        description: "Organized indoor badminton mixer with shuttlecocks included.",
        categoryId: addedCat.id,
        eventType: "sports_slot",
        startAt: start1,
        endAt: end1,
        citySlug: "vijayawada",
        localitySlug: "kanuru",
        venueName: "Kanuru Indoor Smash Court",
        address: "100 Feet Road, Kanuru, Vijayawada 520007",
        indoorOutdoor: "indoor",
        priceMode: "free",
        capacity: 12,
        capacityReliable: true,
        availabilityMode: "instant",
        cancellationPolicy: "Cancel at least 2 hours before start.",
        supportContact: "kanuru.host@destiva.local",
        posterUrl: "/demo-posters/badminton-court.jpg",
        targetStatus: "published",
      },
    });

    // Duplicate listing guard rejects identical title + overlapping schedule
    await assert.rejects(
      () =>
        createOrganizerEvent(db, {
          actorUserId: hostUser.user.userId,
          organizer: verifiedOrg,
          isAdmin: false,
          rawInput: {
            title: "Kanuru Badminton Sunday Open Ladder",
            summary: "Duplicate submission attempt.",
            description: "Attempt to create duplicate event on same schedule.",
            categoryId: addedCat.id,
            eventType: "sports_slot",
            startAt: start1,
            endAt: end1,
            citySlug: "vijayawada",
            localitySlug: "kanuru",
            venueName: "Kanuru Indoor Smash Court",
            address: "100 Feet Road, Kanuru, Vijayawada 520007",
            priceMode: "free",
            availabilityMode: "instant",
            targetStatus: "published",
          },
        }),
      (err: OrganiserError) => err.statusCode === 409,
    );

    // Booking 4 free spots boosts real popularity ranking
    await createBooking(db, {
      userId: attendeeAuth.user.userId,
      rawInput: { eventId: created.id, quantity: 4 },
    });

    const popSearch = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", sort: "popular", limit: 20 },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(popSearch.events[0]?.id, created.id);

    // Search suggestions work cleanly with production allowDemoContent=false
    const liveSug = await getSearchSuggestions(db, {
      citySlug: "vijayawada",
      q: "Badminton",
      allowDemoContent: false,
    });
    assert.ok(liveSug.events.some((e) => e.slug === created.slug));

    // Report listing -> surfaces in admin workspace -> admin can suspend live listing
    await submitModerationReport(db, {
      reporterUserId: attendeeAuth.user.userId,
      rawInput: {
        targetType: "event",
        targetId: created.id,
        reason: "safety_concern",
        details: "Court flooring wet check required.",
      },
    });
    const workspace = await listAdminModerationWorkspace(db);
    assert.ok(
      workspace.pendingEvents.some((e) => e.id === created.id && e.hasOpenReport),
    );

    // Suspending organiser immediately hides their published listings from discovery and blocks creation
    await reviewEntityVerification(db, {
      actorUserId: adminAuth.user.userId,
      rawInput: {
        kind: "verify_entity",
        entityType: "organizer",
        entityId: org.id,
        verificationStatus: "suspended",
        note: "Temporarily paused pending safety inspection.",
      },
    });

    const afterOrgSuspendSearch = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", q: "Kanuru Badminton" },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(afterOrgSuspendSearch.events.length, 0);

    const directDetail = await getEventBySlug(db, created.slug, new Set(), {
      allowDemoContent: false,
    });
    assert.equal(directDetail, null);

    // Admin suspend decision archives listing cleanly
    const modSuspended = await moderateEventListing(db, {
      actorUserId: adminAuth.user.userId,
      rawInput: {
        kind: "moderate_event",
        eventId: created.id,
        decision: "suspend",
        note: "Suspended until court floor check completes.",
      },
    });
    assert.equal(modSuspended.status, "archived");
  });
});
