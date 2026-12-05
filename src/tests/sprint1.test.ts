import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/db";
import {
  auditLogs,
  categories,
  cities,
  localities,
  profiles,
  sessions,
  userRoles,
  users,
} from "@/db/schema";
import {
  DEMO_ACCOUNT_PASSWORD,
  DEMO_ACCOUNTS,
  seedDatabase,
} from "@/db/seed";
import { hashPassword, verifyPassword } from "@/server/modules/auth/password";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import {
  assertHasRole,
  AuthorizationError,
  hasAnyRole,
} from "@/server/modules/auth/rbac";
import {
  authenticateUser,
  AuthServiceError,
  logoutUser,
  registerUser,
} from "@/server/modules/auth/service";
import { getSessionByRawToken } from "@/server/modules/auth/session";
import {
  LocationPreferenceError,
  updateLocationPreference,
} from "@/server/modules/preferences/location";
import {
  getActiveCategoryTree,
  getCitiesWithLocalities,
  resolveCitySelection,
} from "@/server/modules/taxonomy/service";

describe("Sprint 1 Foundation", () => {
  let testDb: Awaited<ReturnType<typeof createTestDb>>;

  before(async () => {
    testDb = await createTestDb();
  });

  after(async () => {
    await testDb.close();
  });

  beforeEach(async () => {
    await testDb.db.delete(auditLogs);
    await testDb.db.delete(sessions);
    await testDb.db.delete(userRoles);
    await testDb.db.delete(profiles);
    await testDb.db.delete(users);
    await testDb.db.delete(localities);
    await testDb.db.delete(cities);
    await testDb.db.delete(categories);
  });

  it("hashes and verifies passwords with scrypt", async () => {
    const hash = await hashPassword("Vijayawada!2026");
    assert.ok(hash.startsWith("scrypt$"));
    assert.equal(await verifyPassword("Vijayawada!2026", hash), true);
    assert.equal(await verifyPassword("WrongPassword", hash), false);
    assert.equal(await verifyPassword("Vijayawada!2026", "invalid-format"), false);
  });

  it("seeds Vijayawada, expansion cities, taxonomy, and demo users idempotently", async () => {
    const { db } = testDb;
    const first = await seedDatabase(db, { includeDemoUsers: true });
    assert.equal(first.citiesSeeded, 4);
    assert.equal(first.localitiesSeeded, 10);
    assert.equal(first.demoUsersSeeded, DEMO_ACCOUNTS.length);

    // Idempotent re-run
    await seedDatabase(db, { includeDemoUsers: true });

    const allCities = await getCitiesWithLocalities(db, true);
    assert.equal(allCities.length, 4);

    const vijayawada = allCities.find((c) => c.slug === "vijayawada");
    assert.ok(vijayawada);
    assert.equal(vijayawada.isActive, true);
    assert.equal(vijayawada.localities.length, 10);

    const guntur = allCities.find((c) => c.slug === "guntur");
    assert.ok(guntur);
    assert.equal(guntur.isActive, false);

    // Inactive expansion city falls back to default active city (Vijayawada)
    const fallback = resolveCitySelection(allCities, "guntur", "benz-circle");
    assert.equal(fallback.city?.slug, "vijayawada");
    assert.equal(fallback.locality?.slug, "benz-circle");

    const categoryTree = await getActiveCategoryTree(db);
    assert.equal(categoryTree.length, 11);
    const sports = categoryTree.find((c) => c.slug === "sports");
    assert.ok(sports);
    assert.equal(sports.subcategories.length, 8);

    const seededUsers = await db.select().from(users);
    assert.equal(seededUsers.length, DEMO_ACCOUNTS.length);
    assert.ok(seededUsers.every((u) => u.isDemoAccount));
  });

  it("registers attendee-only user, prevents duplicates, authenticates, and revokes sessions", async () => {
    const { db } = testDb;
    await seedDatabase(db, { includeDemoUsers: false });

    const registered = await registerUser(db, {
      email: "Local.User@example.com",
      password: "StrongPassword123",
      displayName: "Srinivas",
      citySlug: "vijayawada",
      localitySlug: "benz-circle",
    });

    assert.equal(registered.user.email, "local.user@example.com");
    assert.deepEqual(registered.user.roles, ["attendee"]);
    assert.equal(registered.user.citySlug, "vijayawada");
    assert.equal(registered.user.localitySlug, "benz-circle");

    await assert.rejects(
      () =>
        registerUser(db, {
          email: "local.user@example.com",
          password: "StrongPassword123",
          displayName: "Duplicate",
        }),
      (err: unknown) =>
        err instanceof AuthServiceError && err.statusCode === 409,
    );

    await assert.rejects(
      () =>
        authenticateUser(db, {
          email: "local.user@example.com",
          password: "WrongPassword",
        }),
      (err: unknown) =>
        err instanceof AuthServiceError && err.statusCode === 401,
    );

    const loggedIn = await authenticateUser(db, {
      email: "local.user@example.com",
      password: "StrongPassword123",
    });
    const loadedSession = await getSessionByRawToken(db, loggedIn.rawToken);
    assert.ok(loadedSession);
    assert.equal(loadedSession.user.userId, registered.user.userId);

    await logoutUser(db, loggedIn.rawToken, loggedIn.user.userId);
    const afterLogout = await getSessionByRawToken(db, loggedIn.rawToken);
    assert.equal(afterLogout, null);
  });

  it("enforces server-side RBAC for attendee vs admin/organiser/venue roles", async () => {
    const { db } = testDb;
    await seedDatabase(db, { includeDemoUsers: true });

    const attendeeAuth = await authenticateUser(db, {
      email: "attendee.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    const attendeeSession = await getSessionByRawToken(
      db,
      attendeeAuth.rawToken,
    );
    assert.ok(attendeeSession);
    assert.equal(hasAnyRole(attendeeSession.user, ["attendee"]), true);
    assert.equal(hasAnyRole(attendeeSession.user, ["admin"]), false);

    assert.throws(
      () => assertHasRole(attendeeSession, ["admin"]),
      (err: unknown) =>
        err instanceof AuthorizationError &&
        err.code === "FORBIDDEN" &&
        err.statusCode === 403,
    );

    const adminAuth = await authenticateUser(db, {
      email: "admin.demo@destiva.local",
      password: DEMO_ACCOUNT_PASSWORD,
    });
    const adminSession = await getSessionByRawToken(db, adminAuth.rawToken);
    assert.ok(adminSession);
    assert.doesNotThrow(() => assertHasRole(adminSession, ["admin"]));
  });

  it("validates and persists active city/locality preferences while rejecting inactive cities", async () => {
    const { db } = testDb;
    await seedDatabase(db, { includeDemoUsers: false });

    const registered = await registerUser(db, {
      email: "loc.tester@example.com",
      password: "StrongPassword123",
      displayName: "Karthik",
    });

    const updated = await updateLocationPreference(
      db,
      { citySlug: "vijayawada", localitySlug: "mg-road" },
      registered.user.userId,
    );
    assert.equal(updated.city.slug, "vijayawada");
    assert.equal(updated.locality?.slug, "mg-road");

    const [profileRow] = await db
      .select({ localityId: profiles.localityId })
      .from(profiles)
      .where(eq(profiles.userId, registered.user.userId))
      .limit(1);
    assert.equal(profileRow?.localityId, updated.locality?.id);

    await assert.rejects(
      () =>
        updateLocationPreference(db, {
          citySlug: "guntur",
          localitySlug: null,
        }),
      (err: unknown) =>
        err instanceof LocationPreferenceError && err.statusCode === 400,
    );

    await assert.rejects(
      () =>
        updateLocationPreference(db, {
          citySlug: "vijayawada",
          localitySlug: "non-existent-area",
        }),
      (err: unknown) =>
        err instanceof LocationPreferenceError && err.statusCode === 400,
    );
  });

  it("rate limits repeated auth attempts within the time window", () => {
    const key = `test-rate-${Date.now()}`;
    const baseTime = 1_700_000_000_000;

    assert.equal(checkRateLimit(key, 2, 60_000, baseTime).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60_000, baseTime + 100).allowed, true);
    const blocked = checkRateLimit(key, 2, 60_000, baseTime + 200);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds > 0);

    // Resets after window passes
    assert.equal(
      checkRateLimit(key, 2, 60_000, baseTime + 60_001).allowed,
      true,
    );
  });
});
