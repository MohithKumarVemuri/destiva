import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { clearEnvCacheForTest } from "@/config/env";
import { createTestDb, type AppDatabase } from "@/db";
import { auditLogs, events, profiles, savedItems, sessions, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import {
  AccountDeletionError,
  deactivateAndAnonymizeUser,
} from "@/server/modules/auth/account-deletion";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { authenticateUser, registerUser } from "@/server/modules/auth/service";
import {
  cancelBooking,
  createBooking,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { dispatchBookingEmailIfConfigured } from "@/server/modules/notifications/email";
import { logServerEvent } from "@/server/modules/observability/logger";
import { PaymentError } from "@/server/modules/payments/gateway";
import { authorizeSandboxPaymentForBooking } from "@/server/modules/payments/service";
import { toggleSavedEvent } from "@/server/modules/saved/service";

describe("Sprint 5.0 — Production Engineering, Security, Concurrency & Compliance", () => {
  let dbHandle: Awaited<ReturnType<typeof createTestDb>>;
  let db: AppDatabase;

  before(async () => {
    dbHandle = await createTestDb();
    db = dbHandle.db;
    await seedDatabase(db, { includeDemoUsers: true });
  });

  after(async () => {
    await dbHandle.close();
  });

  it("redacts secrets, PII emails, tokens, and Postgres URIs in structured server logs", () => {
    const captured: string[] = [];
    const origError = console.error;
    console.error = (msg?: unknown) => {
      captured.push(String(msg));
    };

    try {
      logServerEvent("error", "security.redaction_test", {
        password: "SuperSecretPassword!1",
        rawToken: "tok_secret_value_123456",
        razorpay_signature: "sig_abc_def",
        email: "private@example.com",
        dbUrl: "postgresql://postgres:realpass@db.supabase.co:5432/postgres",
        safeField: "vijayawada",
        latencyMs: 12,
      });
    } finally {
      console.error = origError;
    }

    assert.equal(captured.length, 1);
    const line = captured[0]!;
    assert.equal(line.includes("SuperSecretPassword!1"), false);
    assert.equal(line.includes("tok_secret_value_123456"), false);
    assert.equal(line.includes("sig_abc_def"), false);
    assert.equal(line.includes("private@example.com"), false);
    assert.equal(line.includes("realpass"), false);
    const parsed = JSON.parse(line) as Record<string, unknown>;
    assert.equal(parsed.safeField, "vijayawada");
    assert.equal(parsed.latencyMs, 12);
    assert.equal(parsed.password, "[REDACTED]");
    assert.equal(parsed.email, "[REDACTED]");
    assert.equal(parsed.dbUrl, "[REDACTED_DB_URI]");
  });

  it("enforces bounded rate-limit windows and prunes stale buckets safely", () => {
    const t0 = 1_700_000_000_000;
    const key = "test:sprint10:rl";
    assert.equal(checkRateLimit(key, 2, 10_000, t0).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000, t0 + 100).allowed, true);
    const blocked = checkRateLimit(key, 2, 10_000, t0 + 200);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds >= 1);

    // Populate > 5100 stale entries then insert after expiry window to trigger prune
    for (let i = 0; i < 5_100; i++) {
      checkRateLimit(`test:flood:${i}`, 5, 1_000, t0);
    }
    const postWindow = checkRateLimit(key, 2, 10_000, t0 + 15_000);
    assert.equal(postWindow.allowed, true);
  });

  it("retries transient email failures gracefully with bounded backoff", async () => {
    const prevKey = process.env.RESEND_API_KEY;
    const prevFrom = process.env.EMAIL_FROM;
    const origFetch = globalThis.fetch;

    try {
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_FROM;
      const unconfigured = await dispatchBookingEmailIfConfigured({
        toEmail: "attendee@example.com",
        subject: "Test",
        text: "Body",
      });
      assert.deepEqual(unconfigured, { sent: false, provider: "none", attempts: 0 });

      process.env.RESEND_API_KEY = "re_test_mock_key";
      process.env.EMAIL_FROM = "DESTIVA <noreply@destiva.in>";

      let calls = 0;
      globalThis.fetch = (async () => {
        calls += 1;
        if (calls === 1) return new Response("rate limit", { status: 429 });
        if (calls === 2) return new Response("server err", { status: 503 });
        return new Response("{}", { status: 200 });
      }) as typeof fetch;

      const recovered = await dispatchBookingEmailIfConfigured({
        toEmail: "attendee@example.com",
        subject: "Confirmed",
        text: "Your pass is ready",
      });
      assert.deepEqual(recovered, { sent: true, provider: "resend", attempts: 3 });
    } finally {
      globalThis.fetch = origFetch;
      if (prevKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prevKey;
      if (prevFrom === undefined) delete process.env.EMAIL_FROM;
      else process.env.EMAIL_FROM = prevFrom;
    }
  });

  it("prevents capacity overselling under concurrent bookings and blocks double QR check-in races", async () => {
    const { events: freeEvents } = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", priceMode: "free", limit: 20 },
      new Set(),
      { allowDemoContent: true },
    );
    const nowMs = Date.now();
    const targetEvent = freeEvents.find(
      (e) =>
        e.availability.canBook &&
        new Date(e.endAt).getTime() > nowMs + 60_000,
    );
    assert.ok(targetEvent);

    // Constrain event capacity to 3 spots remaining for concurrency test
    await db
      .update(events)
      .set({
        capacity: 10,
        registeredCount: 7,
        capacityReliable: true,
        status: "published",
      })
      .where(eq(events.id, targetEvent.id));

    const racers = await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        registerUser(db, {
          displayName: `Racer ${idx + 1}`,
          email: `racer.${idx + 1}.${Date.now()}@example.com`,
          password: "Password!2026",
          citySlug: "vijayawada",
        }),
      ),
    );

    const raceResults = await Promise.allSettled(
      racers.map((r) =>
        createBooking(db, {
          userId: r.user.userId,
          rawInput: { eventId: targetEvent.id, quantity: 1 },
        }),
      ),
    );

    const confirmed = raceResults.filter((r) => r.status === "fulfilled");
    assert.equal(
      confirmed.length,
      3,
      "Row-level lock must strictly admit 3 racers and reject the remaining 5",
    );

    const [updatedEv] = await db
      .select({ registeredCount: events.registeredCount, status: events.status })
      .from(events)
      .where(eq(events.id, targetEvent.id))
      .limit(1);
    assert.equal(updatedEv?.registeredCount, 10);
    assert.equal(updatedEv?.status, "full");

    // Atomic QR double-scan race against the first confirmed ticket
    const [adminUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "admin.demo@destiva.local"))
      .limit(1);
    assert.ok(adminUser);

    const firstBooking = confirmed[0]!;
    assert.equal(firstBooking.status, "fulfilled");
    const ticketRef = firstBooking.value.ticketRefs[0]!;

    const scanRace = await Promise.all(
      Array.from({ length: 5 }, () =>
        verifyAndCheckInTicket(db, {
          actorUserId: adminUser.id,
          organizerId: null,
          isAdmin: true,
          eventId: targetEvent.id,
          rawInput: { ticketRef, method: "manual" },
        }),
      ),
    );

    const checkIns = scanRace.filter((r) => r.outcome === "checked_in");
    const duplicates = scanRace.filter((r) => r.outcome === "already_checked_in");
    assert.equal(checkIns.length, 1, "Only 1 concurrent scan can succeed");
    assert.equal(duplicates.length, 4, "Remaining 4 concurrent scans must reject cleanly");
  });

  it("blocks user deactivation while holding active bookings and cleanly anonymises after settlement", async () => {
    const member = await registerUser(db, {
      displayName: "Sanya Privacy",
      email: "sanya.privacy@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

    const { events: freeEvents } = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", priceMode: "free", limit: 20 },
      new Set(),
      { allowDemoContent: true },
    );
    // Find another upcoming published event (not full), or reopen the seeded free event if earlier concurrency test filled it
    const nowMs = Date.now();
    let openEvent = freeEvents.find(
      (e) =>
        e.availability.canBook &&
        new Date(e.endAt).getTime() > nowMs + 60_000,
    );
    if (!openEvent) {
      const candidate =
        freeEvents.find((e) => new Date(e.endAt).getTime() > nowMs + 60_000) ??
        freeEvents[0];
      if (candidate) {
        await db
          .update(events)
          .set({
            capacity: 25,
            registeredCount: 0,
            capacityReliable: true,
            status: "published",
          })
          .where(eq(events.id, candidate.id));
        const { events: refreshed } = await searchPublishedEvents(
          db,
          { citySlug: "vijayawada", priceMode: "free", limit: 20 },
          new Set(),
          { allowDemoContent: true },
        );
        openEvent = refreshed.find(
          (e) =>
            e.availability.canBook &&
            new Date(e.endAt).getTime() > nowMs + 60_000,
        );
      }
    }
    assert.ok(openEvent);

    await toggleSavedEvent(db, {
      userId: member.user.userId,
      itemId: openEvent.id,
      allowDemoContent: true,
    });

    const activeBooking = await createBooking(db, {
      userId: member.user.userId,
      rawInput: { eventId: openEvent.id, quantity: 1 },
    });

    // Cannot deactivate while holding an active upcoming confirmed pass
    await assert.rejects(
      () => deactivateAndAnonymizeUser(db, member.user.userId),
      (err: unknown) =>
        err instanceof AccountDeletionError && err.code === "ACTIVE_UPCOMING_BOOKINGS",
    );

    // Cancel upcoming booking, then deactivate
    await cancelBooking(db, {
      actorUserId: member.user.userId,
      isAdmin: false,
      bookingId: activeBooking.bookingId,
      rawInput: { reason: "Closing account" },
    });

    const deactivated = await deactivateAndAnonymizeUser(db, member.user.userId);
    assert.deepEqual(deactivated, { deactivated: true });

    const [[u], [p], savedAfter, sessAfter, auditAfter] = await Promise.all([
      db.select().from(users).where(eq(users.id, member.user.userId)).limit(1),
      db.select().from(profiles).where(eq(profiles.userId, member.user.userId)).limit(1),
      db.select().from(savedItems).where(eq(savedItems.userId, member.user.userId)),
      db.select().from(sessions).where(eq(sessions.userId, member.user.userId)),
      db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.targetId, member.user.userId)),
    ]);

    assert.equal(u?.isActive, false);
    assert.ok(u?.email.endsWith("@anonymized.invalid"));
    assert.equal(p?.displayName, "Deleted Account");
    assert.equal(savedAfter.length, 0);
    assert.equal(sessAfter.length, 0);
    assert.ok(auditAfter.some((a) => a.action === "account.deactivated_anonymized"));

    // Deactivated account cannot log back in
    await assert.rejects(() =>
      authenticateUser(db, {
        email: u!.email,
        password: "Password!2026",
      }),
    );
  });

  it("blocks simulated sandbox payments when PAYMENT_GATEWAY_MODE is razorpay_test", async () => {
    const prevMode = process.env.PAYMENT_GATEWAY_MODE;
    const prevKey = process.env.RAZORPAY_KEY_ID;
    const prevSecret = process.env.RAZORPAY_KEY_SECRET;

    try {
      process.env.PAYMENT_GATEWAY_MODE = "razorpay_test";
      process.env.RAZORPAY_KEY_ID = "rzp_test_sprint501_mock";
      process.env.RAZORPAY_KEY_SECRET = "test_secret_sprint501";
      clearEnvCacheForTest();

      await assert.rejects(
        () =>
          authorizeSandboxPaymentForBooking(db, {
            actorUserId: "00000000-0000-4000-8000-000000000001",
            rawInput: {
              bookingId: "00000000-0000-4000-8000-000000000002",
              scenario: "success",
            },
          }),
        (err: unknown) =>
          err instanceof PaymentError && err.code === "SANDBOX_SIMULATOR_DISABLED",
      );
    } finally {
      if (prevMode === undefined) delete process.env.PAYMENT_GATEWAY_MODE;
      else process.env.PAYMENT_GATEWAY_MODE = prevMode;
      if (prevKey === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = prevKey;
      if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = prevSecret;
      clearEnvCacheForTest();
    }
  });
});
