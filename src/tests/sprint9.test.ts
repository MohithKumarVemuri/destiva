import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { createTestDb, type AppDatabase } from "@/db";
import { bookings, notifications, referrals, users } from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { registerUser } from "@/server/modules/auth/service";
import {
  cancelBooking,
  createBooking,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { getGrowthAnalyticsDashboard } from "@/server/modules/growth/analytics";
import {
  attributeReferralOnSignup,
  getOrCreateReferralCode,
  getReferralDashboardForUser,
  qualifyReferralIfEligibleInTx,
  ReferralError,
} from "@/server/modules/growth/referrals";
import {
  dispatchOptInRetentionNotifications,
  getRetentionDashboardForUser,
  recordEventView,
  updateUserNotificationPreferences,
} from "@/server/modules/growth/retention-loyalty";
import {
  createGroupPlan,
  getPublicGroupPlanView,
  recordExperienceShare,
  SocialGroupError,
  updateGroupPlanParticipation,
} from "@/server/modules/growth/social-groups";
import { toggleSavedEvent } from "@/server/modules/saved/service";
import { getCitiesWithLocalities } from "@/server/modules/taxonomy/service";

describe("Sprint 4.9 — Growth, Retention & Multi-City Expansion", () => {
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

  it("issues opaque referral codes, blocks self-referrals & duplicates, and grants non-monetary perks only on verified bookings", async () => {
    const referrer = await registerUser(db, {
      displayName: "Aarav Referrer",
      email: "aarav.ref@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      localitySlug: "benz-circle",
    });

    const refCode = await getOrCreateReferralCode(db, referrer.user.userId);
    assert.ok(refCode.startsWith("DST-"));
    assert.equal(refCode.includes("aarav"), false, "Referral code must not expose PII");

    // Self-referral must fail explicitly
    await assert.rejects(
      () =>
        attributeReferralOnSignup(db, {
          newUserId: referrer.user.userId,
          referralCode: refCode,
          citySlug: "vijayawada",
        }),
      (err: unknown) => err instanceof ReferralError && err.code === "SELF_REFERRAL_FORBIDDEN",
    );

    // Real friend signs up with ref code
    const invitee = await registerUser(db, {
      displayName: "Meera Invitee",
      email: "meera.invitee@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      localitySlug: "labbipet",
      referralCode: refCode,
    });

    const dupAttempt = await attributeReferralOnSignup(db, {
      newUserId: invitee.user.userId,
      referralCode: refCode,
    });
    assert.equal(dupAttempt.attributed, false);
    assert.equal(dupAttempt.reason, "ALREADY_ATTRIBUTED");

    const beforeBookingDash = await getReferralDashboardForUser(db, referrer.user.userId);
    assert.equal(beforeBookingDash.stats.totalAttributed, 1);
    assert.equal(beforeBookingDash.stats.qualifiedOrRewarded, 0);
    assert.equal(beforeBookingDash.stats.pendingQualification, 1);
    assert.equal(beforeBookingDash.history[0]?.maskedInvitee, "M***");

    // Pick a free published event to book cleanly
    const { events: freeEvents } = await searchPublishedEvents(
      db,
      { citySlug: "vijayawada", priceMode: "free", limit: 20 },
      new Set(),
      { allowDemoContent: true },
    );
    const nowMs = Date.now();
    const freeEvent = freeEvents.find(
      (e) =>
        e.availability.canBook &&
        new Date(e.endAt).getTime() > nowMs + 60_000,
    );
    assert.ok(freeEvent, "Seeded upcoming free bookable event must exist");

    // Cancelled booking cannot qualify a referral if tested directly
    const createdBooking = await createBooking(db, {
      userId: invitee.user.userId,
      rawInput: { eventId: freeEvent.id, quantity: 1 },
    });

    // Referral qualified upon confirmed booking, never duplicate-granted
    const afterBookingDash = await getReferralDashboardForUser(db, referrer.user.userId);
    assert.equal(afterBookingDash.stats.qualifiedOrRewarded, 1);
    assert.equal(afterBookingDash.history[0]?.status, "reward_granted");
    assert.equal(afterBookingDash.history[0]?.rewardType, "early_access_perk");

    // Re-running qualification helper is idempotent and yields false
    const duplicateQualify = await qualifyReferralIfEligibleInTx(db, {
      referredUserId: invitee.user.userId,
      sourceBookingId: createdBooking.bookingId,
      citySlug: "vijayawada",
    });
    assert.equal(duplicateQualify.qualified, false);

    // Also prove cancelled booking NEVER qualifies an attributed referral
    const secondInvitee = await registerUser(db, {
      displayName: "Kiran Invitee",
      email: "kiran.cancel@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      referralCode: refCode,
    });
    const fakeCancelledBookingId = "00000000-0000-4000-8000-000000000999";
    const [insertedCancelled] = await db
      .insert(bookings)
      .values({
        id: fakeCancelledBookingId,
        bookingRef: "DST-BK-CANCELTST",
        eventId: freeEvent.id,
        userId: secondInvitee.user.userId,
        quantity: 1,
        unitPriceInr: 0,
        baseAmountInr: 0,
        platformFeeInr: 0,
        taxInr: 0,
        discountInr: 0,
        totalAmountInr: 0,
        status: "cancelled",
        paymentStatus: "free",
        attendeeName: "Kiran Invitee",
      })
      .returning({ id: bookings.id });

    const cancelledQualify = await qualifyReferralIfEligibleInTx(db, {
      referredUserId: secondInvitee.user.userId,
      sourceBookingId: insertedCancelled!.id,
      citySlug: "vijayawada",
    });
    assert.equal(cancelledQualify.qualified, false);

    const [kiranRef] = await db
      .select({ status: referrals.status })
      .from(referrals)
      .where(eq(referrals.referredUserId, secondInvitee.user.userId))
      .limit(1);
    assert.equal(kiranRef?.status, "attributed");
  });

  it("supports social shares, group plan caps, leave/cancel RBAC, and privacy-safe public views", async () => {
    const host = await registerUser(db, {
      displayName: "Rohan CrewHost",
      email: "rohan.host@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const friendOne = await registerUser(db, {
      displayName: "Ananya FriendOne",
      email: "ananya.f1@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });
    const friendTwo = await registerUser(db, {
      displayName: "Vikram FriendTwo",
      email: "vikram.f2@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
    });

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
    assert.ok(targetEvent, "Seeded upcoming free bookable event must exist");

    const shareRes = await recordExperienceShare(db, {
      userId: host.user.userId,
      eventId: targetEvent.id,
      channel: "clipboard",
    });
    assert.equal(shareRes.recorded, true);

    const createdPlan = await createGroupPlan(db, {
      userId: host.user.userId,
      rawInput: {
        eventId: targetEvent.id,
        title: "Sunday Crew Meetup",
        note: "Meet at main gate 15 mins early",
        maxParticipants: 2,
        paymentMode: "individual_checkout",
      },
    });
    assert.ok(createdPlan.planCode.startsWith("GRP-"));

    // Friend 1 joins (now 2/2 spots filled)
    const joinOne = await updateGroupPlanParticipation(db, {
      planCode: createdPlan.planCode,
      userId: friendOne.user.userId,
      rawInput: { action: "join" },
    });
    assert.equal(joinOne.viewerRsvp, "going");

    // Friend 2 blocked cleanly when group maxParticipants (2) reached
    await assert.rejects(
      () =>
        updateGroupPlanParticipation(db, {
          planCode: createdPlan.planCode,
          userId: friendTwo.user.userId,
          rawInput: { action: "join" },
        }),
      (err: unknown) => err instanceof SocialGroupError && err.code === "PLAN_FULL",
    );

    // Public unauthenticated view must never leak PII, emails, or private booking IDs
    const anonView = await getPublicGroupPlanView(db, {
      planCode: createdPlan.planCode,
    });
    assert.ok(anonView);
    assert.equal(anonView.goingCount, 2);
    assert.equal(anonView.spotsRemainingInGroup, 0);
    assert.ok(anonView.paymentResponsibilityNotice.includes("individually"));
    assert.deepEqual(
      [...anonView.participants.map((p) => p.displayName)].sort(),
      ["Ananya", "Rohan"],
    );
    assert.equal(anonView.viewer.viewerBookingId, null);

    // Non-creator cannot cancel the plan
    await assert.rejects(
      () =>
        updateGroupPlanParticipation(db, {
          planCode: createdPlan.planCode,
          userId: friendOne.user.userId,
          rawInput: { action: "cancel_plan" },
        }),
      (err: unknown) => err instanceof SocialGroupError && err.statusCode === 403,
    );

    // Friend 1 leaves -> opens seat -> Friend 2 joins -> Host cancels
    await updateGroupPlanParticipation(db, {
      planCode: createdPlan.planCode,
      userId: friendOne.user.userId,
      rawInput: { action: "leave" },
    });
    const joinTwo = await updateGroupPlanParticipation(db, {
      planCode: createdPlan.planCode,
      userId: friendTwo.user.userId,
      rawInput: { action: "join" },
    });
    assert.equal(joinTwo.viewerRsvp, "going");

    const cancelRes = await updateGroupPlanParticipation(db, {
      planCode: createdPlan.planCode,
      userId: host.user.userId,
      rawInput: { action: "cancel_plan" },
    });
    assert.equal(cancelRes.planStatus, "cancelled");
  });

  it("enforces consent-based retention notifications, recently viewed tracking, and verified loyalty milestones", async () => {
    const seeker = await registerUser(db, {
      displayName: "Diya Retention",
      email: "diya.loyalty@example.com",
      password: "Password!2026",
      citySlug: "vijayawada",
      localitySlug: "benz-circle",
    });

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
    assert.ok(targetEvent, "Seeded upcoming free bookable event must exist");

    // 1. Respect opt-out strictly (0 retention notifications sent)
    await updateUserNotificationPreferences(db, seeker.user.userId, {
      weeklyDigestOptIn: false,
      savedUpdatesOptIn: false,
      reengagementOptIn: false,
      notificationsEmail: false,
    });
    const optedOutRun = await dispatchOptInRetentionNotifications(db, seeker.user.userId);
    assert.equal(optedOutRun.dispatchedCount, 0);

    // 2. Cancelled booking MUST NOT unlock any loyalty badge
    const cancelledPass = await createBooking(db, {
      userId: seeker.user.userId,
      rawInput: { eventId: targetEvent.id, quantity: 1 },
    });
    await cancelBooking(db, {
      actorUserId: seeker.user.userId,
      isAdmin: false,
      bookingId: cancelledPass.bookingId,
      rawInput: { reason: "Testing no loyalty credit for cancelled passes" },
    });

    const afterCancelDash = await getRetentionDashboardForUser(db, seeker.user.userId);
    assert.equal(
      afterCancelDash.badges.length,
      0,
      "Cancelled bookings must never unlock verified loyalty badges",
    );

    // 3. Recently viewed + saved + opt-in notifications + deduplication
    await recordEventView(db, {
      userId: seeker.user.userId,
      eventId: targetEvent.id,
      citySlug: "vijayawada",
    });
    await toggleSavedEvent(db, {
      userId: seeker.user.userId,
      itemId: targetEvent.id,
      allowDemoContent: true,
    });
    await updateUserNotificationPreferences(db, seeker.user.userId, {
      weeklyDigestOptIn: true,
      savedUpdatesOptIn: true,
      reengagementOptIn: true,
      notificationsEmail: false,
    });

    const firstOptInDispatch = await dispatchOptInRetentionNotifications(db, seeker.user.userId);
    assert.ok(firstOptInDispatch.dispatchedCount >= 1);
    const secondOptInDispatch = await dispatchOptInRetentionNotifications(db, seeker.user.userId);
    assert.equal(
      secondOptInDispatch.dispatchedCount,
      0,
      "Duplicate retention notifications within the window must be suppressed",
    );

    const notifRows = await db
      .select({ type: notifications.type })
      .from(notifications)
      .where(eq(notifications.recipientUserId, seeker.user.userId));
    assert.ok(notifRows.some((n) => n.type === "weekly_digest"));

    // 4. Verified confirmed booking + QR check-in + crew plan unlocks verified milestones
    const confirmedPass = await createBooking(db, {
      userId: seeker.user.userId,
      rawInput: { eventId: targetEvent.id, quantity: 1 },
    });

    await createGroupPlan(db, {
      userId: seeker.user.userId,
      rawInput: {
        eventId: targetEvent.id,
        title: "Diya Weekend Crew",
        maxParticipants: 4,
        paymentMode: "individual_checkout",
      },
    });

    const [adminUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "admin.demo@destiva.local"))
      .limit(1);
    assert.ok(adminUser);

    const ticketRef = confirmedPass.ticketRefs[0];
    assert.ok(ticketRef);

    const scanResult = await verifyAndCheckInTicket(db, {
      actorUserId: adminUser.id,
      organizerId: null,
      isAdmin: true,
      eventId: targetEvent.id,
      rawInput: { ticketRef, method: "manual" },
    });
    assert.equal(scanResult.ok, true);
    assert.equal(scanResult.outcome, "checked_in");

    const finalRetention = await getRetentionDashboardForUser(db, seeker.user.userId);
    assert.ok(finalRetention.recentlyViewed.some((e) => e.id === targetEvent.id));
    assert.ok(finalRetention.personalizedRecommendations.length > 0);
    assert.equal(finalRetention.verifiedStats.verifiedBookingsCount, 1);
    assert.equal(finalRetention.verifiedStats.verifiedCheckInsCount, 1);
    const badgeCodes = new Set(finalRetention.badges.map((b) => b.badgeCode));
    assert.ok(badgeCodes.has("first_checkin"));
    assert.ok(badgeCodes.has("community_group_host"));
  });

  it("verifies multi-city expansion model and computes authentic growth analytics from DB", async () => {
    const allCities = await getCitiesWithLocalities(db, true);
    assert.equal(allCities.length, 5);

    const bySlug = new Map(allCities.map((c) => [c.slug, c]));
    assert.equal(bySlug.get("vijayawada")?.isActive, true);
    assert.equal(bySlug.get("vijayawada")?.localities.length, 11);

    for (const [slug, expectedLocalities] of [
      ["guntur", 3],
      ["visakhapatnam", 4],
      ["hyderabad", 5],
      ["tirupati", 0],
    ] as const) {
      const city = bySlug.get(slug);
      assert.ok(city, `Expected city ${slug}`);
      assert.equal(city.isActive, false, `${slug} must be marked pre-launch`);
      assert.equal(city.localities.length, expectedLocalities);
    }

    const analytics = await getGrowthAnalyticsDashboard(db);
    assert.ok(analytics.summary.totalRegisteredUsers >= 5);
    assert.ok(analytics.summary.confirmedBookingsTotal >= 2);
    assert.ok(analytics.summary.referralsAttributed >= 2);
    assert.ok(analytics.summary.referralsQualified >= 1);
    assert.ok(analytics.summary.groupPlansTotal >= 1);
    assert.ok(analytics.summary.experienceSharesCount >= 1);
    assert.equal(analytics.cityMetrics.length, 5);

    const hydMetric = analytics.cityMetrics.find((m) => m.slug === "hyderabad");
    assert.ok(hydMetric);
    assert.equal(hydMetric.launchStatusLabel, "Expansion Ready (Pre-Launch)");
    assert.equal(hydMetric.publishedEventsCount, 0);

    const vjaMetric = analytics.cityMetrics.find((m) => m.slug === "vijayawada");
    assert.ok(vjaMetric);
    assert.equal(vjaMetric.launchStatusLabel, "Active Launch City");
    assert.ok(vjaMetric.publishedEventsCount > 0);
  });
});
