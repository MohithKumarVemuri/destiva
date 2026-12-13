import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { createTestDb, type AppDatabase } from "@/db";
import { categories, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { listAdminUsers, updateAdminUserRoleOrStatus } from "@/server/modules/admin/users";
import { assertAuthenticated, assertHasRole, AuthorizationError } from "@/server/modules/auth/rbac";
import { registerUser } from "@/server/modules/auth/service";
import {
  BookingError,
  cancelBooking,
  createBooking,
  getBookingDetailForUser,
  getOrganizerEventCheckInDashboard,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { reviewEntityVerification } from "@/server/modules/moderation/service";
import {
  createOrganizerEvent,
  getOrganizerForUser,
  OrganiserError,
  updateOrganizerEvent,
  upsertOrganizerProfile,
} from "@/server/modules/organiser/service";
import { getBookingReceiptDto } from "@/server/modules/payments/ledger";

describe("Sprint 5.0.3 — RBAC, Multi-Tenant Isolation & QR Security Negative Tests", () => {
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

  it("enforces strict role isolation across Admin, Host A, Host B, User A, User B, and QR check-ins", async () => {
    const [sportsCat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, "sports"))
      .limit(1);
    assert.ok(sportsCat);

    const hostA = await registerUser(db, {
      displayName: "Host Alpha",
      email: "host.alpha.sec@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const hostB = await registerUser(db, {
      displayName: "Host Beta",
      email: "host.beta.sec@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const userA = await registerUser(db, {
      displayName: "User Alpha",
      email: "user.alpha.sec@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const userB = await registerUser(db, {
      displayName: "User Beta",
      email: "user.beta.sec@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

    // Unauthenticated visitors blocked from protected APIs (401)
    assert.throws(
      () => assertAuthenticated(null),
      (e: unknown) => e instanceof AuthorizationError && e.statusCode === 401,
    );
    assert.throws(
      () => assertHasRole(null, ["admin"]),
      (e: unknown) => e instanceof AuthorizationError && e.statusCode === 401,
    );

    // User A cannot access Host or Admin routes (403), and cannot self-escalate role
    assert.throws(
      () =>
        assertHasRole(
          {
            sessionId: "s",
            expiresAt: new Date(Date.now() + 60_000),
            user: userA.user,
          },
          ["organiser", "admin"],
        ),
      (e: unknown) => e instanceof AuthorizationError && e.statusCode === 403,
    );
    assert.throws(
      () =>
        assertHasRole(
          {
            sessionId: "s",
            expiresAt: new Date(Date.now() + 60_000),
            user: userA.user,
          },
          ["admin"],
        ),
      (e: unknown) => e instanceof AuthorizationError && e.statusCode === 403,
    );

    // Admin grants & verifies Host A and Host B cleanly (audit logged)
    const orgA = await upsertOrganizerProfile(db, hostA.user.userId, {
      name: "Alpha Sports Hub",
      contactName: "Host Alpha",
      contactEmail: "host.alpha.sec@example.com",
      contactPhone: "+91 98480 33441",
      organizerType: "sports_club",
      citySlug: "vijayawada",
      operatingArea: "Benz Circle",
      websiteUrl: "https://destiva.vercel.app",
      description: "Host Alpha verified sports sessions in Benz Circle.",
      acceptPolicy: true,
    });
    const orgB = await upsertOrganizerProfile(db, hostB.user.userId, {
      name: "Beta Cultural Collective",
      contactName: "Host Beta",
      contactEmail: "host.beta.sec@example.com",
      contactPhone: "+91 98480 33442",
      organizerType: "community",
      citySlug: "vijayawada",
      operatingArea: "Labbipet",
      websiteUrl: "https://destiva.vercel.app",
      description: "Host Beta verified community sessions in Labbipet.",
      acceptPolicy: true,
    });

    await reviewEntityVerification(db, {
      actorUserId: adminUserId,
      rawInput: {
        entityType: "organizer",
        entityId: orgA.id,
        verificationStatus: "verified",
      },
    });
    await reviewEntityVerification(db, {
      actorUserId: adminUserId,
      rawInput: {
        entityType: "organizer",
        entityId: orgB.id,
        verificationStatus: "verified",
      },
    });

    const verifiedA = (await getOrganizerForUser(db, hostA.user.userId))!;
    const verifiedB = (await getOrganizerForUser(db, hostB.user.userId))!;

    // Host A cannot access Admin role-grant API
    assert.throws(
      () =>
        assertHasRole(
          {
            sessionId: "s",
            expiresAt: new Date(Date.now() + 60_000),
            user: { ...hostA.user, roles: ["attendee", "organiser"] },
          },
          ["admin"],
        ),
      (e: unknown) => e instanceof AuthorizationError && e.statusCode === 403,
    );

    // Admin listAdminUsers never exposes passwordHash
    const listedUsers = await listAdminUsers(db);
    assert.ok(listedUsers.length >= 4);
    assert.equal("passwordHash" in (listedUsers[0] as unknown as Record<string, unknown>), false);

    // Admin cannot deactivate own account
    await assert.rejects(
      () =>
        updateAdminUserRoleOrStatus(db, {
          actorUserId: adminUserId,
          rawInput: { userId: adminUserId, action: "set_active", isActive: false },
        }),
      /cannot deactivate your own admin account/i,
    );

    const startAt = new Date(Date.now() + 48 * 3_600_000).toISOString();
    const endAt = new Date(Date.now() + 50 * 3_600_000).toISOString();

    const eventA = await createOrganizerEvent(db, {
      actorUserId: hostA.user.userId,
      organizer: verifiedA,
      isAdmin: false,
      rawInput: {
        title: "Alpha Cricket Evening",
        summary: "Host A evening turf session at Benz Circle.",
        description: "Verified Host A sports meetup for RBAC security testing.",
        categoryId: sportsCat.id,
        eventType: "sports_slot",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "benz-circle",
        venueName: "Benz Turf A",
        address: "MG Road Service Lane, Benz Circle, Vijayawada",
        priceMode: "free",
        capacity: 5,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    const eventB = await createOrganizerEvent(db, {
      actorUserId: hostB.user.userId,
      organizer: verifiedB,
      isAdmin: false,
      rawInput: {
        title: "Beta Acoustic Night",
        summary: "Host B acoustic jam session at Labbipet.",
        description: "Verified Host B acoustic session for cross-host isolation checks.",
        categoryId: sportsCat.id,
        eventType: "meetup",
        startAt,
        endAt,
        citySlug: "vijayawada",
        localitySlug: "labbipet",
        venueName: "Labbipet Courtyard",
        address: "Labbipet Main Road, Vijayawada",
        priceMode: "free",
        capacity: 5,
        capacityReliable: true,
        availabilityMode: "instant",
        targetStatus: "published",
      },
    });

    // Host A cannot edit Host B's event or view Host B's check-in dashboard
    await assert.rejects(
      () =>
        updateOrganizerEvent(db, {
          actorUserId: hostA.user.userId,
          organizerId: verifiedA.id,
          isVerifiedOrganizer: true,
          isAdmin: false,
          eventId: eventB.id,
          rawInput: {
            title: "Hijacked Beta Night",
            summary: "Should be rejected by ownership check.",
            description: "Attempted cross-host edit must fail with 403.",
            categoryId: sportsCat.id,
            eventType: "meetup",
            startAt,
            endAt,
            citySlug: "vijayawada",
            venueName: "Labbipet Courtyard",
            address: "Labbipet Main Road, Vijayawada",
            priceMode: "free",
            targetStatus: "published",
          },
        }),
      (e: unknown) => e instanceof OrganiserError && e.statusCode === 403,
    );

    await assert.rejects(
      () =>
        getOrganizerEventCheckInDashboard(db, {
          eventId: eventB.id,
          organizerId: verifiedA.id,
          isAdmin: false,
        }),
      (e: unknown) => e instanceof BookingError && e.statusCode === 403,
    );

    // User A books Event A; User B books Event A too (then cancels for QR test)
    const bookingA = await createBooking(db, {
      userId: userA.user.userId,
      rawInput: { eventId: eventA.id, quantity: 1 },
    });
    const bookingB = await createBooking(db, {
      userId: userB.user.userId,
      rawInput: { eventId: eventA.id, quantity: 1 },
    });

    // User B CANNOT read User A's booking detail or receipt
    const crossDetail = await getBookingDetailForUser(
      db,
      userB.user.userId,
      bookingA.bookingId,
    );
    assert.equal(crossDetail, null);

    const crossReceipt = await getBookingReceiptDto(db, {
      actorUserId: userB.user.userId,
      isAdmin: false,
      bookingId: bookingA.bookingId,
    });
    assert.equal(crossReceipt, null);

    // QR payload must NOT contain personal email/phone/userId
    const detailA = await getBookingDetailForUser(
      db,
      userA.user.userId,
      bookingA.bookingId,
    );
    assert.ok(detailA);
    const tokenA = detailA.tickets[0]!.qrToken;
    assert.equal(tokenA.includes(userA.user.email), false);
    assert.equal(tokenA.includes(userA.user.userId), false);

    // Invalid QR rejected (404)
    const invalidScan = await verifyAndCheckInTicket(db, {
      actorUserId: hostA.user.userId,
      organizerId: verifiedA.id,
      isAdmin: false,
      eventId: eventA.id,
      rawInput: { token: "FORGED_INVALID_QR_TOKEN_999999", method: "qr" },
    });
    assert.equal(invalidScan.ok, false);
    assert.equal(invalidScan.httpStatus, 404);
    assert.equal(invalidScan.outcome, "invalid");

    // Host B CANNOT scan tickets at Host A's event (403)
    await assert.rejects(
      () =>
        verifyAndCheckInTicket(db, {
          actorUserId: hostB.user.userId,
          organizerId: verifiedB.id,
          isAdmin: false,
          eventId: eventA.id,
          rawInput: { token: tokenA, method: "qr" },
        }),
      (e: unknown) => e instanceof BookingError && e.statusCode === 403,
    );

    // Host B scanning User A's ticket at Host B's own event -> wrong_event (400)
    const wrongEventScan = await verifyAndCheckInTicket(db, {
      actorUserId: hostB.user.userId,
      organizerId: verifiedB.id,
      isAdmin: false,
      eventId: eventB.id,
      rawInput: { token: tokenA, method: "qr" },
    });
    assert.equal(wrongEventScan.ok, false);
    assert.equal(wrongEventScan.httpStatus, 400);
    assert.equal(wrongEventScan.outcome, "wrong_event");

    // Valid Host A scan -> checked_in; duplicate scan -> 409 already_checked_in
    const validScan = await verifyAndCheckInTicket(db, {
      actorUserId: hostA.user.userId,
      organizerId: verifiedA.id,
      isAdmin: false,
      eventId: eventA.id,
      rawInput: { token: tokenA, method: "qr" },
    });
    assert.equal(validScan.ok, true);
    assert.equal(validScan.outcome, "checked_in");

    const dupScan = await verifyAndCheckInTicket(db, {
      actorUserId: hostA.user.userId,
      organizerId: verifiedA.id,
      isAdmin: false,
      eventId: eventA.id,
      rawInput: { token: tokenA, method: "qr" },
    });
    assert.equal(dupScan.ok, false);
    assert.equal(dupScan.httpStatus, 409);
    assert.equal(dupScan.outcome, "already_checked_in");

    // Cancelled ticket cannot be scanned (409 cancelled)
    const detailB = await getBookingDetailForUser(
      db,
      userB.user.userId,
      bookingB.bookingId,
    );
    assert.ok(detailB);
    const tokenB = detailB.tickets[0]!.qrToken;

    await cancelBooking(db, {
      actorUserId: userB.user.userId,
      isAdmin: false,
      bookingId: bookingB.bookingId,
      rawInput: { reason: "Security test cancel" },
    });

    const cancelledScan = await verifyAndCheckInTicket(db, {
      actorUserId: hostA.user.userId,
      organizerId: verifiedA.id,
      isAdmin: false,
      eventId: eventA.id,
      rawInput: { token: tokenB, method: "qr" },
    });
    assert.equal(cancelledScan.ok, false);
    assert.equal(cancelledScan.httpStatus, 409);
    assert.equal(cancelledScan.outcome, "cancelled");

    // Host A organiser dashboard exposes only minimum holderName (never email)
    const dashA = await getOrganizerEventCheckInDashboard(db, {
      eventId: eventA.id,
      organizerId: verifiedA.id,
      isAdmin: false,
    });
    assert.ok(dashA.attendees.length >= 2);
    assert.equal("email" in (dashA.attendees[0] as unknown as Record<string, unknown>), false);
  });
});
