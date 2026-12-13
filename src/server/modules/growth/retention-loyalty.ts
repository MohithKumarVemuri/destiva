import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import {
  bookings,
  cities,
  events,
  groupPlans,
  localities,
  loyaltyBadges,
  profiles,
  recentlyViewedEvents,
  referrals,
  savedItems,
  tickets,
  type LoyaltyBadgeCode,
} from "@/db/schema";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import type { PublicEventCardDto } from "@/server/modules/discovery/types";
import { insertNotification } from "@/server/modules/notifications/service";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { trackGrowthEvent } from "./analytics";

export const notificationPreferencesSchema = z.object({
  weeklyDigestOptIn: z.boolean().default(true),
  savedUpdatesOptIn: z.boolean().default(true),
  reengagementOptIn: z.boolean().default(false),
  notificationsEmail: z.boolean().default(false),
});

export interface NotificationPreferencesDto {
  weeklyDigestOptIn: boolean;
  savedUpdatesOptIn: boolean;
  reengagementOptIn: boolean;
  notificationsEmail: boolean;
}

export interface LoyaltyBadgeDto {
  badgeCode: LoyaltyBadgeCode;
  title: string;
  description: string;
  perkLabel: string;
  earnedAt: string;
}

export interface RetentionDashboardDto {
  recentlyViewed: PublicEventCardDto[];
  personalizedRecommendations: PublicEventCardDto[];
  notificationPreferences: NotificationPreferencesDto;
  badges: LoyaltyBadgeDto[];
  verifiedStats: {
    verifiedBookingsCount: number;
    verifiedCheckInsCount: number;
    distinctLocalitiesCount: number;
  };
}

export async function recordEventView(
  db: AppDatabase,
  params: {
    userId?: string | null;
    eventId: string;
    citySlug?: string | null;
    fromSearch?: boolean;
  },
): Promise<void> {
  const now = new Date();
  if (params.userId) {
    await db
      .insert(recentlyViewedEvents)
      .values({
        userId: params.userId,
        eventId: params.eventId,
        viewCount: 1,
        lastViewedAt: now,
      })
      .onConflictDoUpdate({
        target: [recentlyViewedEvents.userId, recentlyViewedEvents.eventId],
        set: {
          viewCount: sql`${recentlyViewedEvents.viewCount} + 1`,
          lastViewedAt: now,
        },
      });
  }

  await trackGrowthEvent(db, {
    eventName: "event_viewed",
    userId: params.userId ?? null,
    citySlug: params.citySlug ?? null,
    entityType: "event",
    entityId: params.eventId,
    metadata: {
      fromSearch: Boolean(params.fromSearch),
    },
  });
}

export async function getUserNotificationPreferences(
  db: AppDatabase,
  userId: string,
): Promise<NotificationPreferencesDto> {
  const [row] = await db
    .select({ preferences: profiles.preferences })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const prefs = row?.preferences ?? {};
  return {
    weeklyDigestOptIn: prefs.weeklyDigestOptIn ?? true,
    savedUpdatesOptIn: prefs.savedUpdatesOptIn ?? true,
    reengagementOptIn: prefs.reengagementOptIn ?? false,
    notificationsEmail: prefs.notificationsEmail ?? false,
  };
}

export async function updateUserNotificationPreferences(
  db: AppDatabase,
  userId: string,
  rawInput: unknown,
): Promise<NotificationPreferencesDto> {
  const input = notificationPreferencesSchema.parse(rawInput);

  const [row] = await db
    .select({ preferences: profiles.preferences })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const merged = {
    ...(row?.preferences ?? {}),
    weeklyDigestOptIn: input.weeklyDigestOptIn,
    savedUpdatesOptIn: input.savedUpdatesOptIn,
    reengagementOptIn: input.reengagementOptIn,
    notificationsEmail: input.notificationsEmail,
  };

  await db
    .update(profiles)
    .set({ preferences: merged, updatedAt: new Date() })
    .where(eq(profiles.userId, userId));

  return input;
}

/**
 * Evaluates and grants loyalty milestone badges strictly from verified non-cancelled
 * bookings, checked-in tickets, and reward-granted referrals.
 */
export async function syncVerifiedLoyaltyBadges(
  db: AppDatabase,
  userId: string,
): Promise<LoyaltyBadgeDto[]> {
  const now = new Date();
  const [confirmedBookingRows, checkedInRows, qualifiedRefs, userPlans] =
    await Promise.all([
      db
        .select({
          bookingId: bookings.id,
          localityId: events.localityId,
        })
        .from(bookings)
        .innerJoin(events, eq(bookings.eventId, events.id))
        .where(
          and(
            eq(bookings.userId, userId),
            inArray(bookings.status, ["confirmed", "completed"]),
          ),
        ),
      db
        .select({ id: tickets.id, bookingId: tickets.bookingId })
        .from(tickets)
        .where(and(eq(tickets.userId, userId), eq(tickets.status, "checked_in"))),
      db
        .select({ id: referrals.id })
        .from(referrals)
        .where(
          and(
            eq(referrals.referrerUserId, userId),
            eq(referrals.status, "reward_granted"),
          ),
        ),
      db
        .select({ id: groupPlans.id })
        .from(groupPlans)
        .where(
          and(
            eq(groupPlans.creatorUserId, userId),
            inArray(groupPlans.status, ["open", "locked", "completed"]),
          ),
        ),
    ]);

  const distinctLocalities = new Set(
    confirmedBookingRows
      .map((b) => b.localityId)
      .filter((id): id is string => Boolean(id)),
  );

  const earnedSpecs: Array<{
    condition: boolean;
    badgeCode: LoyaltyBadgeCode;
    title: string;
    description: string;
    perkLabel: string;
    sourceBookingId: string | null;
  }> = [
    {
      condition: checkedInRows.length >= 1,
      badgeCode: "first_checkin",
      title: "Verified First Check-In",
      description: "Checked into a real-world DESTIVA experience with QR verification.",
      perkLabel: "Verified Attendee milestone",
      sourceBookingId: checkedInRows[0]?.bookingId ?? null,
    },
    {
      condition: confirmedBookingRows.length >= 3,
      badgeCode: "three_experiences",
      title: "City Regular (3+ Experiences)",
      description: "Completed 3 verified non-cancelled local bookings.",
      perkLabel: "Early-access drop eligibility",
      sourceBookingId: confirmedBookingRows[0]?.bookingId ?? null,
    },
    {
      condition: distinctLocalities.size >= 2,
      badgeCode: "multi_locality_explorer",
      title: "Multi-Neighbourhood Explorer",
      description: "Booked verified experiences across 2 or more city areas.",
      perkLabel: "Locality Explorer distinction",
      sourceBookingId: confirmedBookingRows[0]?.bookingId ?? null,
    },
    {
      condition: qualifiedRefs.length >= 1,
      badgeCode: "referral_champion",
      title: "Trusted City Ambassador",
      description: "Invited an explorer who completed a verified DESTIVA booking.",
      perkLabel: "Early-access drops & referral perk eligibility",
      sourceBookingId: null,
    },
    {
      condition: userPlans.length >= 1 && confirmedBookingRows.length >= 1,
      badgeCode: "community_group_host",
      title: "Crew Coordinator",
      description: "Created a community group plan paired with an active booking.",
      perkLabel: "Verified group planner badge",
      sourceBookingId: confirmedBookingRows[0]?.bookingId ?? null,
    },
  ];

  for (const spec of earnedSpecs) {
    if (spec.condition) {
      await db
        .insert(loyaltyBadges)
        .values({
          userId,
          badgeCode: spec.badgeCode,
          title: spec.title,
          description: spec.description,
          perkLabel: spec.perkLabel,
          sourceBookingId: spec.sourceBookingId,
          earnedAt: now,
        })
        .onConflictDoNothing({
          target: [loyaltyBadges.userId, loyaltyBadges.badgeCode],
        });
    }
  }

  const stored = await db
    .select()
    .from(loyaltyBadges)
    .where(eq(loyaltyBadges.userId, userId))
    .orderBy(desc(loyaltyBadges.earnedAt));

  return stored.map((b) => ({
    badgeCode: b.badgeCode,
    title: b.title,
    description: b.description,
    perkLabel: b.perkLabel,
    earnedAt: b.earnedAt.toISOString(),
  }));
}

/**
 * Generates consent-respecting, deduplicated retention notifications
 * (weekly digest, saved event updates, re-engagement nudges) without spamming.
 */
export async function dispatchOptInRetentionNotifications(
  db: AppDatabase,
  userId: string,
): Promise<{ dispatchedCount: number }> {
  const prefs = await getUserNotificationPreferences(db, userId);
  const now = new Date();
  const in48h = new Date(now.getTime() + 48 * 3_600_000);
  let dispatchedCount = 0;

  const [profileCity] = await db
    .select({ citySlug: cities.slug })
    .from(profiles)
    .leftJoin(cities, eq(profiles.cityId, cities.id))
    .where(eq(profiles.userId, userId))
    .limit(1);
  const citySlug = profileCity?.citySlug ?? "vijayawada";

  const { events: cityEvents } = await searchPublishedEvents(
    db,
    { citySlug, sort: "popular", limit: 20 },
    new Set(),
  );

  // 1. Saved event starting soon / update alert (when opted in)
  if (prefs.savedUpdatesOptIn) {
    const savedRows = await db
      .select({ itemId: savedItems.itemId })
      .from(savedItems)
      .where(
        and(eq(savedItems.userId, userId), eq(savedItems.itemType, "event")),
      );
    const savedSet = new Set(savedRows.map((s) => s.itemId));

    for (const ev of cityEvents) {
      if (!savedSet.has(ev.id)) continue;
      const startMs = new Date(ev.startAt).getTime();
      if (startMs > now.getTime() && startMs <= in48h.getTime() && ev.availability.canBook) {
        const sent = await insertNotification(db, {
          recipientUserId: userId,
          audience: "attendee",
          type: "saved_event_update",
          title: `Saved experience coming up · ${ev.title}`,
          message: `${ev.title} (${ev.availability.label}) starts soon in ${ev.localityName ?? ev.cityName}.`,
          eventId: ev.id,
          eventTitle: ev.title,
          statusLabel: "Saved Alert",
          actionUrl: `/events/${ev.slug}`,
          dedupeKey: `saved_update:${ev.id}:${now.toISOString().slice(0, 10)}`,
        });
        if (sent) dispatchedCount += 1;
      }
    }
  }

  // 2. Weekly city digest (max 1 per week)
  if (prefs.weeklyDigestOptIn && cityEvents.length > 0) {
    const weekNumber = Math.floor(now.getTime() / (7 * 86_400_000));
    const topPick = cityEvents[0]!;
    const sent = await insertNotification(db, {
      recipientUserId: userId,
      audience: "attendee",
      type: "weekly_digest",
      title: `This week in ${topPick.cityName} · Top pick: ${topPick.title}`,
      message: `${cityEvents.length} live experiences active right now including ${topPick.title}. Browse weekend & nearby picks.`,
      eventId: topPick.id,
      eventTitle: topPick.title,
      statusLabel: "Weekly Digest",
      actionUrl: "/explore?date=weekend",
      dedupeKey: `weekly_digest:${citySlug}:${weekNumber}`,
    });
    if (sent) dispatchedCount += 1;
  }

  // 3. Re-engagement nudge ONLY when user explicitly opted in and has views/saves with no recent booking
  if (prefs.reengagementOptIn) {
    const [recentBk] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(eq(bookings.userId, userId), eq(bookings.status, "confirmed")),
      )
      .limit(1);

    if (!recentBk && cityEvents.length > 0) {
      const fortnightBucket = Math.floor(now.getTime() / (14 * 86_400_000));
      const sent = await insertNotification(db, {
        recipientUserId: userId,
        audience: "attendee",
        type: "reengagement_nudge",
        title: `Fresh sessions open in ${cityEvents[0]!.cityName}`,
        message: `Spots are open for ${cityEvents[0]!.title} and other local sessions tailored to your saved interests.`,
        eventId: cityEvents[0]!.id,
        statusLabel: "Personalized Pick",
        actionUrl: "/explore",
        dedupeKey: `reengage:${fortnightBucket}`,
      });
      if (sent) dispatchedCount += 1;
    }
  }

  return { dispatchedCount };
}

export async function getRetentionDashboardForUser(
  db: AppDatabase,
  userId: string,
): Promise<RetentionDashboardDto> {
  const [
    prefs,
    badges,
    savedIds,
    recentRows,
    profileLoc,
    confirmedStatsRows,
    checkedInCountRows,
  ] = await Promise.all([
    getUserNotificationPreferences(db, userId),
    syncVerifiedLoyaltyBadges(db, userId),
    getSavedEventIdsForUser(db, userId),
    db
      .select({ eventId: recentlyViewedEvents.eventId })
      .from(recentlyViewedEvents)
      .where(eq(recentlyViewedEvents.userId, userId))
      .orderBy(desc(recentlyViewedEvents.lastViewedAt))
      .limit(8),
    db
      .select({
        citySlug: cities.slug,
        localitySlug: localities.slug,
      })
      .from(profiles)
      .leftJoin(cities, eq(profiles.cityId, cities.id))
      .leftJoin(localities, eq(profiles.localityId, localities.id))
      .where(eq(profiles.userId, userId))
      .limit(1),
    db
      .select({ id: bookings.id, localityId: events.localityId })
      .from(bookings)
      .innerJoin(events, eq(bookings.eventId, events.id))
      .where(
        and(
          eq(bookings.userId, userId),
          inArray(bookings.status, ["confirmed", "completed"]),
        ),
      ),
    db
      .select({ id: tickets.id })
      .from(tickets)
      .where(and(eq(tickets.userId, userId), eq(tickets.status, "checked_in"))),
  ]);

  const activeCitySlug = profileLoc[0]?.citySlug ?? "vijayawada";
  const preferredLocalitySlug = profileLoc[0]?.localitySlug ?? null;

  const { events: allCityEvents } = await searchPublishedEvents(
    db,
    { citySlug: activeCitySlug, sort: "recommended", limit: 60 },
    savedIds,
  );

  const byId = new Map(allCityEvents.map((e) => [e.id, e]));
  const recentlyViewed = recentRows
    .map((r) => byId.get(r.eventId))
    .filter((e): e is PublicEventCardDto => Boolean(e))
    .slice(0, 6);

  const preferredCategories = new Set<string>([
    ...recentlyViewed.map((e) => e.category.slug),
    ...allCityEvents.filter((e) => savedIds.has(e.id)).map((e) => e.category.slug),
  ]);

  const personalizedRecommendations = [...allCityEvents]
    .sort((a, b) => {
      const score = (e: PublicEventCardDto) =>
        (preferredCategories.has(e.category.slug) ? 4 : 0) +
        (preferredLocalitySlug && e.localitySlug === preferredLocalitySlug ? 2 : 0) +
        (e.availability.canBook ? 2 : 0) +
        (e.organizer.isVerified ? 1 : 0);
      return score(b) - score(a);
    })
    .slice(0, 4);

  const distinctLocalities = new Set(
    confirmedStatsRows
      .map((r) => r.localityId)
      .filter((id): id is string => Boolean(id)),
  );

  return {
    recentlyViewed,
    personalizedRecommendations,
    notificationPreferences: prefs,
    badges,
    verifiedStats: {
      verifiedBookingsCount: confirmedStatsRows.length,
      verifiedCheckInsCount: checkedInCountRows.length,
      distinctLocalitiesCount: distinctLocalities.size,
    },
  };
}
