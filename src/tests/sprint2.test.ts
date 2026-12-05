import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/db";
import {
  auditLogs,
  categories,
  cities,
  eventMedia,
  events,
  localities,
  organizers,
  profiles,
  savedItems,
  sessions,
  userRoles,
  users,
  venues,
} from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { registerUser } from "@/server/modules/auth/service";
import {
  deriveEventAvailability,
  resolveDateFilterRange,
} from "@/server/modules/discovery/availability";
import {
  getEventBySlug,
  getHomeFeedSections,
  getRelatedEvents,
  searchPublishedEvents,
} from "@/server/modules/discovery/service";
import {
  getSavedEventIdsForUser,
  getSavedEventsForUser,
  SavedItemError,
  toggleSavedEvent,
} from "@/server/modules/saved/service";

describe("Sprint 2 Discovery & Saved Items", () => {
  let testDb: Awaited<ReturnType<typeof createTestDb>>;

  before(async () => {
    testDb = await createTestDb();
  });

  after(async () => {
    await testDb.close();
  });

  beforeEach(async () => {
    await testDb.db.delete(savedItems);
    await testDb.db.delete(eventMedia);
    await testDb.db.delete(events);
    await testDb.db.delete(venues);
    await testDb.db.delete(organizers);
    await testDb.db.delete(auditLogs);
    await testDb.db.delete(sessions);
    await testDb.db.delete(userRoles);
    await testDb.db.delete(profiles);
    await testDb.db.delete(users);
    await testDb.db.delete(localities);
    await testDb.db.delete(cities);
    await testDb.db.delete(categories);
  });

  it("derives transparent availability states without inventing capacity", () => {
    const base = {
      status: "published" as const,
      capacity: 20,
      registeredCount: 5,
      capacityReliable: true,
      availabilityMode: "instant" as const,
      priceMode: "paid" as const,
      registrationOpenAt: null,
      registrationCloseAt: null,
    };

    const avail = deriveEventAvailability(base);
    assert.equal(avail.code, "available");
    assert.equal(avail.canBook, true);
    assert.equal(avail.remainingSpots, 15);

    const few = deriveEventAvailability({ ...base, registeredCount: 18 });
    assert.equal(few.code, "few_spots_left");
    assert.equal(few.remainingSpots, 2);

    const full = deriveEventAvailability({ ...base, registeredCount: 20 });
    assert.equal(full.code, "sold_out");
    assert.equal(full.canBook, false);
    assert.equal(full.remainingSpots, 0);

    const unreliable = deriveEventAvailability({
      ...base,
      capacityReliable: false,
      availabilityMode: "request_only",
    });
    assert.equal(unreliable.code, "request_only");
    assert.equal(unreliable.remainingSpots, null);

    const cancelled = deriveEventAvailability({
      ...base,
      status: "cancelled",
    });
    assert.equal(cancelled.code, "cancelled");
    assert.equal(cancelled.canBook, false);
  });

  it("computes IST date preset boundaries accurately", () => {
    // 2026-12-03 10:30 UTC = 2026-12-03 16:00 IST (Thursday)
    const now = new Date("2026-12-03T10:30:00.000Z");
    const today = resolveDateFilterRange("today", null, null, now);
    assert.ok(today);
    assert.equal(today.start.toISOString(), "2026-12-02T18:30:00.000Z");
    assert.equal(today.end.toISOString(), "2026-12-03T18:29:59.999Z");

    const weekend = resolveDateFilterRange("weekend", null, null, now);
    assert.ok(weekend);
    assert.equal(weekend.start.toISOString(), "2026-12-04T18:30:00.000Z");
    assert.equal(weekend.end.toISOString(), "2026-12-06T18:29:59.999Z");
  });

  it("filters, searches, sorts, and hides demo listings when allowDemoContent=false", async () => {
    const { db } = testDb;
    const seeded = await seedDatabase(db, {
      includeDemoUsers: true,
      includeDemoContent: true,
    });
    assert.ok(seeded.demoEventsSeeded >= 8);

    // Default discovery in dev returns published & full (not cancelled)
    const allDev = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada" },
      new Set(),
      { allowDemoContent: true },
    );
    assert.ok(allDev.total >= 7);
    assert.ok(allDev.events.every((e) => e.isDemoContent));
    assert.ok(allDev.events.every((e) => e.status !== "cancelled"));

    // Production guard: allowDemoContent=false returns 0 demo events
    const prod = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada" },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(prod.total, 0);

    // Sports parent category includes Cricket, Badminton, Pickleball
    const sports = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", categorySlug: "sports" },
      new Set(),
      { allowDemoContent: true },
    );
    assert.equal(sports.total, 3);

    // Subcategory filter
    const cricket = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", categorySlug: "sports-cricket" },
      new Set(),
      { allowDemoContent: true },
    );
    assert.equal(cricket.total, 1);
    assert.equal(
      cricket.events[0]?.slug,
      "demo-floodlit-box-cricket-benz-circle",
    );

    // Keyword + free + indoor filter
    const karaoke = await searchPublishedEvents(
      db,
      {
        citySlug: "vijayawada",
        q: "karaoke",
        priceMode: "free",
        indoorOutdoor: "indoor",
      },
      new Set(),
      { allowDemoContent: true },
    );
    assert.equal(karaoke.total, 1);
    assert.equal(karaoke.events[0]?.priceMode, "free");

    // Available-only excludes sold-out Meetup
    const available = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", availableOnly: true },
      new Set(),
      { allowDemoContent: true },
    );
    assert.ok(
      !available.events.some(
        (e) => e.slug === "demo-board-games-meetup-moghalrajpuram",
      ),
    );

    // Nearest sort with locality coords
    const nearest = await searchPublishedEvents(
      db,
      {
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        sort: "nearest",
      },
      new Set(),
      { allowDemoContent: true },
    );
    assert.equal(nearest.nearestApplied, true);
    assert.equal(nearest.events[0]?.localitySlug, "benz-circle");

    // Home feed sections
    const feed = await getHomeFeedSections(
      db,
      { citySlug: "vijayawada", localitySlug: "benz-circle" },
      { allowDemoContent: true },
    );
    assert.ok(feed.happeningToday.length >= 1);
    assert.ok(feed.nearYou.length >= 1);
    assert.ok(feed.freeEvents.length >= 1);
  });

  it("loads public and cancelled event details while hiding drafts and private organiser contacts", async () => {
    const { db } = testDb;
    await seedDatabase(db, {
      includeDemoUsers: true,
      includeDemoContent: true,
    });

    const cancelled = await getEventBySlug(
      db,
      "demo-tadepalli-indie-session-cancelled",
      new Set(),
      { allowDemoContent: true },
    );
    assert.ok(cancelled);
    assert.equal(cancelled.status, "cancelled");
    assert.equal(cancelled.availability.canBook, false);
    assert.ok(cancelled.cancellationReason);

    // Insert a draft event and verify public lookup returns null
    const [org] = await db.select().from(organizers).limit(1);
    const [city] = await db
      .select()
      .from(cities)
      .where(eq(cities.slug, "vijayawada"))
      .limit(1);
    const [cat] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, "sports"))
      .limit(1);

    assert.ok(org && city && cat);
    await db.insert(events).values({
      organizerId: org.id,
      title: "Hidden Draft Event",
      slug: "hidden-draft-event",
      summary: "Draft only",
      description: "Should not be public",
      categoryId: cat.id,
      status: "draft",
      startAt: new Date(Date.now() + 86400_000),
      endAt: new Date(Date.now() + 90000_000),
      venueName: "Test Venue",
      address: "Vijayawada",
      cityId: city.id,
      isDemoContent: false,
    });

    const draftLookup = await getEventBySlug(
      db,
      "hidden-draft-event",
      new Set(),
      { allowDemoContent: true },
    );
    assert.equal(draftLookup, null);
  });

  it("persists save and unsave toggles in PostgreSQL and rejects invalid targets", async () => {
    const { db } = testDb;
    await seedDatabase(db, {
      includeDemoUsers: true,
      includeDemoContent: true,
    });

    const { user } = await registerUser(db, {
      email: "saver@example.com",
      password: "StrongPassword123",
      displayName: "Lakshmi",
    });

    const target = await getEventBySlug(
      db,
      "demo-floodlit-box-cricket-benz-circle",
      new Set(),
      { allowDemoContent: true },
    );
    assert.ok(target);

    const saved1 = await toggleSavedEvent(db, {
      userId: user.userId,
      itemId: target.id,
      allowDemoContent: true,
    });
    assert.equal(saved1.saved, true);

    const savedIds = await getSavedEventIdsForUser(db, user.userId);
    assert.equal(savedIds.has(target.id), true);

    const savedList = await getSavedEventsForUser(db, user.userId, {
      allowDemoContent: true,
    });
    assert.equal(savedList.length, 1);
    assert.equal(savedList[0]?.id, target.id);

    const saved2 = await toggleSavedEvent(db, {
      userId: user.userId,
      itemId: target.id,
      allowDemoContent: true,
    });
    assert.equal(saved2.saved, false);

    const afterUnsave = await getSavedEventsForUser(db, user.userId, {
      allowDemoContent: true,
    });
    assert.equal(afterUnsave.length, 0);

    await assert.rejects(
      () =>
        toggleSavedEvent(db, {
          userId: user.userId,
          itemId: "00000000-0000-4000-8000-000000000000",
          allowDemoContent: true,
        }),
      (err: unknown) => err instanceof SavedItemError && err.statusCode === 404,
    );
  });

  it("returns related published experiences excluding the current item", async () => {
    const { db } = testDb;
    await seedDatabase(db, {
      includeDemoUsers: true,
      includeDemoContent: true,
    });

    const current = await getEventBySlug(
      db,
      "demo-floodlit-box-cricket-benz-circle",
      new Set(),
      { allowDemoContent: true },
    );
    assert.ok(current);

    const related = await getRelatedEvents(
      db,
      {
        excludeEventId: current.id,
        citySlug: current.citySlug,
        categorySlug: current.category.slug,
        localitySlug: current.localitySlug,
        limit: 3,
      },
      { allowDemoContent: true },
    );

    assert.equal(related.length, 3);
    assert.equal(related.some((e) => e.id === current.id), false);
    assert.equal(related[0]?.category.slug, "sports");
  });
});
