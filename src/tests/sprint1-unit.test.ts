import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, verifyPassword } from "@/server/modules/auth/password";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import {
  assertAuthenticated,
  assertHasRole,
  AuthorizationError,
  hasAnyRole,
} from "@/server/modules/auth/rbac";
import {
  loginInputSchema,
  registerInputSchema,
} from "@/server/modules/auth/service";
import { hashSessionToken, type SessionContext } from "@/server/modules/auth/session";
import { updateLocationSchema } from "@/server/modules/preferences/location";
import {
  resolveCitySelection,
  type CityWithLocalities,
} from "@/server/modules/taxonomy/service";

const SAMPLE_CITIES: CityWithLocalities[] = [
  {
    id: "city-vja",
    name: "Vijayawada",
    state: "Andhra Pradesh",
    country: "India",
    slug: "vijayawada",
    timezone: "Asia/Kolkata",
    isActive: true,
    isDefault: true,
    localities: [
      {
        id: "loc-benz",
        name: "Benz Circle",
        slug: "benz-circle",
        latitude: 16.4998,
        longitude: 80.6545,
      },
      {
        id: "loc-mg",
        name: "MG Road",
        slug: "mg-road",
        latitude: 16.5062,
        longitude: 80.648,
      },
    ],
  },
  {
    id: "city-gnt",
    name: "Guntur",
    state: "Andhra Pradesh",
    country: "India",
    slug: "guntur",
    timezone: "Asia/Kolkata",
    isActive: false,
    isDefault: false,
    localities: [],
  },
];

function makeSession(roles: SessionContext["user"]["roles"]): SessionContext {
  return {
    sessionId: "sess-1",
    expiresAt: new Date(Date.now() + 3600_000),
    user: {
      userId: "user-1",
      email: "user@example.com",
      displayName: "Test User",
      avatarUrl: null,
      cityId: "city-vja",
      citySlug: "vijayawada",
      cityName: "Vijayawada",
      localityId: "loc-benz",
      localitySlug: "benz-circle",
      localityName: "Benz Circle",
      preferredLanguage: "en",
      isDemoAccount: false,
      roles,
    },
  };
}

describe("Sprint 1 Core Unit Rules", () => {
  it("hashes and verifies scrypt passwords and HMAC session tokens", async () => {
    const hash = await hashPassword("Vijayawada!2026");
    assert.ok(hash.startsWith("scrypt$"));
    assert.equal(await verifyPassword("Vijayawada!2026", hash), true);
    assert.equal(await verifyPassword("WrongPassword", hash), false);
    assert.equal(await verifyPassword("Vijayawada!2026", "malformed"), false);

    const tokenA = hashSessionToken("raw-token-example-123456");
    const tokenB = hashSessionToken("raw-token-example-123456");
    assert.equal(tokenA, tokenB);
    assert.notEqual(tokenA, "raw-token-example-123456");
  });

  it("enforces RBAC role checks server-side", () => {
    assert.throws(
      () => assertAuthenticated(null),
      (err: unknown) =>
        err instanceof AuthorizationError &&
        err.code === "UNAUTHENTICATED" &&
        err.statusCode === 401,
    );

    const attendeeSession = makeSession(["attendee"]);
    assert.equal(hasAnyRole(attendeeSession.user, ["attendee"]), true);
    assert.equal(hasAnyRole(attendeeSession.user, ["admin"]), false);

    assert.throws(
      () => assertHasRole(attendeeSession, ["organiser", "admin"]),
      (err: unknown) =>
        err instanceof AuthorizationError &&
        err.code === "FORBIDDEN" &&
        err.statusCode === 403,
    );

    const organiserSession = makeSession(["attendee", "organiser"]);
    assert.doesNotThrow(() =>
      assertHasRole(organiserSession, ["organiser", "admin"]),
    );
  });

  it("resolves active city & locality with Vijayawada default fallback", () => {
    const fallback = resolveCitySelection(SAMPLE_CITIES, "guntur", "benz-circle");
    assert.equal(fallback.city?.slug, "vijayawada");
    assert.equal(fallback.locality?.slug, "benz-circle");

    const invalidLoc = resolveCitySelection(
      SAMPLE_CITIES,
      "vijayawada",
      "unknown-area",
    );
    assert.equal(invalidLoc.city?.slug, "vijayawada");
    assert.equal(invalidLoc.locality, null);
  });

  it("validates auth and location input schemas", () => {
    assert.equal(
      registerInputSchema.safeParse({
        email: "new@example.com",
        password: "short",
        displayName: "Ravi",
      }).success,
      false,
    );

    assert.equal(
      loginInputSchema.safeParse({
        email: "new@example.com",
        password: "password123",
      }).success,
      true,
    );

    assert.equal(
      updateLocationSchema.safeParse({
        citySlug: "vijayawada",
        localitySlug: "mg-road",
      }).success,
      true,
    );
  });

  it("rate limits repeated attempts within the configured window", () => {
    const key = `unit-rate-${Date.now()}`;
    const t0 = 1_700_000_000_000;

    assert.equal(checkRateLimit(key, 2, 60_000, t0).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60_000, t0 + 100).allowed, true);
    const blocked = checkRateLimit(key, 2, 60_000, t0 + 200);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds > 0);
    assert.equal(checkRateLimit(key, 2, 60_000, t0 + 60_001).allowed, true);
  });
});
