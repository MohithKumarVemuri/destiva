import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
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
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import {
  createOrganizerEvent,
  getOrganizerEvents,
  getOrganizerForUser,
  OrganiserError,
  transitionOrganizerEventStatus,
  updateOrganizerEvent,
  upsertOrganizerProfile,
} from "@/server/modules/organiser/service";
import {
  detectImageFormat,
  readUploadedPoster,
  saveUploadedPoster,
  UploadValidationError,
} from "@/server/modules/storage/local";

describe("Sprint 3 Organiser Publishing & Poster Upload", () => {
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

  it("validates image magic bytes and protects poster uploads against invalid files and traversal", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "destiva-upload-"));
    const prevUploadDir = process.env.UPLOAD_DIR;
    process.env.UPLOAD_DIR = tmpDir;

    try {
      const pngBytes = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      ]);
      assert.equal(detectImageFormat(pngBytes)?.ext, "png");

      const saved = await saveUploadedPoster({
        size: pngBytes.length,
        arrayBuffer: async () =>
          pngBytes.buffer.slice(
            pngBytes.byteOffset,
            pngBytes.byteOffset + pngBytes.byteLength,
          ),
      });
      assert.ok(saved.url.startsWith("/api/uploads/posters/"));
      assert.equal(saved.mimeType, "image/png");

      const loaded = await readUploadedPoster(saved.filename);
      assert.ok(loaded);
      assert.equal(loaded.mimeType, "image/png");

      // Path traversal must return null
      assert.equal(await readUploadedPoster("../package.json"), null);

      // Spoofed SVG/text rejected
      const fakePng = Buffer.from("<svg><script>alert(1)</script></svg>");
      await assert.rejects(
        () =>
          saveUploadedPoster({
            size: fakePng.length,
            arrayBuffer: async () =>
              fakePng.buffer.slice(
                fakePng.byteOffset,
                fakePng.byteOffset + fakePng.byteLength,
              ),
          }),
        (err: unknown) =>
          err instanceof UploadValidationError && err.statusCode === 400,
      );
    } finally {
      process.env.UPLOAD_DIR = prevUploadDir;
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("onboards an attendee as an unverified organiser and blocks direct publishing until verified", async () => {
    const { db } = testDb;
    await seedDatabase(db, { includeDemoUsers: false, includeDemoContent: false });

    const { user } = await registerUser(db, {
      email: "host@example.com",
      password: "StrongPassword123",
      displayName: "Teja",
    });

    const org = await upsertOrganizerProfile(db, user.userId, {
      name: "Vijayawada Board & Brew",
      contactName: "Teja",
      contactEmail: "host@example.com",
      contactPhone: "+91 9876543210",
      organizerType: "community",
      citySlug: "vijayawada",
      operatingArea: "Benz Circle, MG Road",
      websiteUrl: "https://example.com/boardandbrew",
      description:
        "Weekly community board game nights and filter coffee tastings across Vijayawada.",
      acceptPolicy: true,
    });

    assert.equal(org.verificationStatus, "submitted");
    assert.ok(org.policyAcceptedAt);

    const roles = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, user.userId));
    assert.ok(roles.some((r) => r.role === "organiser"));

    const [cat] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, "meetups-community"))
      .limit(1);
    assert.ok(cat);

    const startIso = new Date(Date.now() + 48 * 3600_000).toISOString();
    const endIso = new Date(Date.now() + 50 * 3600_000).toISOString();

    // Unverified organiser cannot publish directly
    await assert.rejects(
      () =>
        createOrganizerEvent(db, {
          actorUserId: user.userId,
          organizer: org,
          isAdmin: false,
          rawInput: {
            title: "Sunday Catan Meetup",
            summary: "Friendly afternoon board games session in Labbipet.",
            description:
              "Join us for two hours of strategy board games with hosts teaching every table.",
            categoryId: cat.id,
            eventType: "meetup",
            startAt: startIso,
            endAt: endIso,
            citySlug: "vijayawada",
            localitySlug: "labbipet",
            venueName: "Labbipet Café",
            address: "Tikkle Road, Labbipet, Vijayawada",
            priceMode: "free",
            targetStatus: "published",
          },
        }),
      (err: unknown) => err instanceof OrganiserError && err.statusCode === 403,
    );

    // Unverified organiser can create draft and submit for review
    const created = await createOrganizerEvent(db, {
      actorUserId: user.userId,
      organizer: org,
      isAdmin: false,
      rawInput: {
        title: "Sunday Catan Meetup",
        summary: "Friendly afternoon board games session in Labbipet.",
        description:
          "Join us for two hours of strategy board games with hosts teaching every table.",
        categoryId: cat.id,
        eventType: "meetup",
        startAt: startIso,
        endAt: endIso,
        citySlug: "vijayawada",
        localitySlug: "labbipet",
        venueName: "Labbipet Café",
        address: "Tikkle Road, Labbipet, Vijayawada",
        priceMode: "free",
        targetStatus: "draft",
      },
    });
    assert.equal(created.status, "draft");

    const submitted = await transitionOrganizerEventStatus(db, {
      actorUserId: user.userId,
      organizerId: org.id,
      isVerifiedOrganizer: false,
      isAdmin: false,
      eventId: created.id,
      rawInput: { status: "pending_review" },
    });
    assert.equal(submitted.status, "pending_review");
  });

  it("enforces ownership and lets verified organisers publish, unpublish, and edit live listings", async () => {
    const { db } = testDb;
    await seedDatabase(db, { includeDemoUsers: true, includeDemoContent: true });

    const [orgUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, "organiser.demo@destiva.local"))
      .limit(1);
    assert.ok(orgUser);

    const org = await getOrganizerForUser(db, orgUser.id);
    assert.ok(org);
    assert.equal(org.verificationStatus, "verified");

    const [cat] = await db
      .select()
      .from(categories)
      .where(eq(categories.slug, "workshops-learning"))
      .limit(1);
    assert.ok(cat);

    const startIso = new Date(Date.now() + 72 * 3600_000).toISOString();
    const endIso = new Date(Date.now() + 74 * 3600_000).toISOString();

    const created = await createOrganizerEvent(db, {
      actorUserId: orgUser.id,
      organizer: org,
      isAdmin: false,
      rawInput: {
        title: "Evening Pottery Wheel Intro",
        summary: "Hands-on beginner wheel throwing session in Vijayawada.",
        description:
          "Learn basic centring and clay shaping with studio tools and clay provided.",
        categoryId: cat.id,
        eventType: "class_workshop",
        startAt: startIso,
        endAt: endIso,
        citySlug: "vijayawada",
        localitySlug: "mg-road",
        venueName: "MG Road Craft Room",
        address: "MG Road, Vijayawada 520010",
        indoorOutdoor: "indoor",
        priceMode: "paid",
        priceAmountInr: 650,
        capacity: 10,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    assert.equal(created.status, "published");

    // Appears in public discovery search even with allowDemoContent=false
    const liveSearch = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", q: "Pottery Wheel" },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(liveSearch.total, 1);
    assert.equal(liveSearch.events[0]?.slug, created.slug);

    // Organiser list includes it
    const orgList = await getOrganizerEvents(db, org.id, "published");
    assert.ok(orgList.some((e) => e.id === created.id));

    // Other user cannot edit or transition this event
    const { user: intruder } = await registerUser(db, {
      email: "intruder@example.com",
      password: "StrongPassword123",
      displayName: "Intruder",
    });

    await assert.rejects(
      () =>
        updateOrganizerEvent(db, {
          actorUserId: intruder.userId,
          organizerId: null,
          isVerifiedOrganizer: false,
          isAdmin: false,
          eventId: created.id,
          rawInput: {
            title: "Hijacked Title",
            summary: "Should fail ownership check.",
            description: "Should fail ownership check on the server.",
            categoryId: cat.id,
            eventType: "class_workshop",
            startAt: startIso,
            endAt: endIso,
            citySlug: "vijayawada",
            venueName: "Test",
            address: "Vijayawada",
            priceMode: "free",
            targetStatus: "draft",
          },
        }),
      (err: unknown) => err instanceof OrganiserError && err.statusCode === 403,
    );

    // Owner unpublishes back to draft -> hidden from public discovery
    await transitionOrganizerEventStatus(db, {
      actorUserId: orgUser.id,
      organizerId: org.id,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: created.id,
      rawInput: { status: "draft" },
    });

    const afterUnpublish = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", q: "Pottery Wheel" },
      new Set(),
      { allowDemoContent: false },
    );
    assert.equal(afterUnpublish.total, 0);
  });
});
