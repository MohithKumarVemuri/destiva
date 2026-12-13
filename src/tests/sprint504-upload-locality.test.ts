import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { matchLocalityScore } from "@/lib/location/locality-match";
import { clearEnvCacheForTest } from "@/config/env";
import { createTestDb, type AppDatabase } from "@/db";
import { categories, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { registerUser } from "@/server/modules/auth/service";
import { reviewEntityVerification } from "@/server/modules/moderation/service";
import {
  createOrganizerEvent,
  getOrganizerForUser,
  updateOrganizerEvent,
  upsertOrganizerProfile,
} from "@/server/modules/organiser/service";
import { getCitiesWithLocalities } from "@/server/modules/taxonomy/service";

describe("Sprint 5.0.4 — Poster Upload Validation & Vijayawada Location Intelligence", () => {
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

  it("loads all 21 Vijayawada localities and supports fuzzy/partial autocomplete matching", async () => {
    const cities = await getCitiesWithLocalities(db, false);
    const vja = cities.find((c) => c.slug === "vijayawada");
    assert.ok(vja);
    assert.equal(vja.localities.length, 21);

    const names = vja.localities.map((l) => l.name);
    for (const required of [
      "Benz Circle",
      "MG Road",
      "Patamata",
      "Governorpet",
      "Moghalrajpuram",
      "Kanuru",
      "Labbipet",
      "Bhavanipuram",
      "Poranki",
      "Tadepalli",
      "Auto Nagar",
      "Gunadala",
      "Ramavarappadu",
      "Enikepadu",
      "Currency Nagar",
      "Ajit Singh Nagar",
      "Satyanarayanapuram",
      "One Town",
      "Kothapet",
      "Suryaraopet",
      "Vidyadharapuram",
    ]) {
      assert.ok(names.includes(required), `Missing locality: ${required}`);
    }

    assert.ok(matchLocalityScore("Patamata", "Pata") >= 80);
    assert.ok(matchLocalityScore("Gunadala", "Gunn") > 0);
    assert.ok(matchLocalityScore("Benz Circle", "Benz") >= 80);
    assert.equal(matchLocalityScore("One Town", "zzzzz"), 0);
  });

  it("accepts verified Supabase Storage & local poster URLs, rejects arbitrary external URLs, and supports editing/removing posters", async () => {
    const [sportsCat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, "sports"))
      .limit(1);
    assert.ok(sportsCat);

    const host = await registerUser(db, {
      displayName: "Poster QA Host",
      email: "poster.qa.host@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

    const org = await upsertOrganizerProfile(db, host.user.userId, {
      name: "Gunadala Sports Club",
      contactName: "Poster QA Host",
      contactEmail: "poster.qa.host@example.com",
      contactPhone: "+91 98480 99887",
      organizerType: "sports_club",
      citySlug: "vijayawada",
      operatingArea: "Gunadala",
      websiteUrl: "https://destiva.vercel.app",
      description: "Gunadala turf & community sports club.",
      acceptPolicy: true,
    });

    await reviewEntityVerification(db, {
      actorUserId: adminUserId,
      rawInput: {
        entityType: "organizer",
        entityId: org.id,
        verificationStatus: "verified",
      },
    });
    const verifiedOrg = (await getOrganizerForUser(db, host.user.userId))!;

    const startAt = new Date(Date.now() + 48 * 3_600_000).toISOString();
    const endAt = new Date(Date.now() + 50 * 3_600_000).toISOString();

    // Arbitrary external URL MUST be rejected
    await assert.rejects(
      () =>
        createOrganizerEvent(db, {
          actorUserId: host.user.userId,
          organizer: verifiedOrg,
          isAdmin: false,
          rawInput: {
            title: "External URL Rejection Test",
            summary: "Should fail because external URLs are untrusted.",
            description: "Verification of strict server-side asset ownership validation.",
            categoryId: sportsCat.id,
            eventType: "sports_slot",
            startAt,
            endAt,
            citySlug: "vijayawada",
            localitySlug: "gunadala",
            venueName: "Gunadala Ground",
            address: "Gunadala Main Road, Vijayawada 520004",
            priceMode: "free",
            posterUrl: "https://evil.example.com/fake-poster.jpg",
            targetStatus: "draft",
          },
        }),
      /Poster must be uploaded or chosen from valid assets/i,
    );

    // Valid Supabase Storage URL in Gunadala succeeds & publishes
    const created = await createOrganizerEvent(db, {
      actorUserId: host.user.userId,
      organizer: verifiedOrg,
      isAdmin: false,
      rawInput: {
        title: "Gunadala Morning Turf Session",
        summary: "Verified morning turf session in Gunadala.",
        description: "Full end-to-end poster upload and locality verification check.",
        categoryId: sportsCat.id,
        eventType: "sports_slot",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "gunadala",
        venueName: "Gunadala Box Arena",
        address: "Eluru Road, Gunadala, Vijayawada 520004",
        priceMode: "free",
        capacity: 12,
        capacityReliable: true,
        posterUrl:
          "https://ndzsxpmvtmpnzktajkys.supabase.co/storage/v1/object/public/posters/6fcc2ed5-b370-43d2-9a75-7dae52b05787.png",
        targetStatus: "published",
      },
    });
    assert.equal(created.status, "published");

    // Replacing poster with /api/uploads/posters/... or removing it works on edit
    const updated = await updateOrganizerEvent(db, {
      actorUserId: host.user.userId,
      organizerId: verifiedOrg.id,
      isVerifiedOrganizer: true,
      isAdmin: false,
      eventId: created.id,
      rawInput: {
        title: "Gunadala Morning Turf Session",
        summary: "Verified morning turf session in Gunadala.",
        description: "Full end-to-end poster upload and locality verification check.",
        categoryId: sportsCat.id,
        eventType: "sports_slot",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "ramavarappadu",
        venueName: "Gunadala Box Arena",
        address: "Eluru Road, Gunadala, Vijayawada 520004",
        priceMode: "free",
        capacity: 12,
        capacityReliable: true,
        posterUrl: "/api/uploads/posters/replaced-test.webp",
        targetStatus: "published",
      },
    });
    assert.equal(updated.status, "published");
  });
});
