import { eq, gte, ne, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  analyticsEvents,
  bookings,
  cities,
  events,
  groupPlanParticipants,
  groupPlans,
  localities,
  organizers,
  referrals,
  savedItems,
  sessions,
  users,
  venues,
  type AnalyticsEventName,
} from "@/db/schema";

type DbOrTx = AppDatabase | Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export const ANALYTICS_EVENT_CATALOG: Array<{
  eventName: AnalyticsEventName;
  trigger: string;
  privacyNote: string;
}> = [
  { eventName: "auth_registered", trigger: "New user signup completed", privacyNote: "User ID + city slug" },
  { eventName: "referral_attributed", trigger: "New signup with valid ?ref= code", privacyNote: "Referrer & referred IDs, no email" },
  { eventName: "referral_qualified", trigger: "Referred user completes non-cancelled booking or check-in", privacyNote: "Non-monetary perk tracked" },
  { eventName: "experience_shared", trigger: "User shares event link explicitly", privacyNote: "Event ID + share channel only" },
  { eventName: "group_plan_created", trigger: "Authenticated user creates crew plan", privacyNote: "Public plan code GRP-..." },
  { eventName: "group_plan_joined", trigger: "Authenticated user joins group plan", privacyNote: "Roster displays first/display name only" },
  { eventName: "event_viewed", trigger: "Signed-in user opens event detail page", privacyNote: "Powers recently viewed personalization" },
  { eventName: "event_saved", trigger: "User toggles save on experience", privacyNote: "Stored in saved_items" },
  { eventName: "booking_confirmed", trigger: "Free reservation or verified payment capture", privacyNote: "Excludes failed/abandoned attempts" },
  { eventName: "booking_checkin", trigger: "Ticket QR verified at venue gate", privacyNote: "Unlocks verified milestone badges" },
  { eventName: "city_switched", trigger: "User updates preferred city or locality", privacyNote: "Tracks expansion demand honestly" },
  { eventName: "organiser_onboarded", trigger: "New local host submits profile", privacyNote: "Always starts unverified/submitted" },
  { eventName: "venue_onboarded", trigger: "New turf/studio venue created", privacyNote: "Requires admin verification before live" },
];

export async function trackGrowthEvent(
  db: DbOrTx,
  input: {
    eventName: AnalyticsEventName;
    userId?: string | null;
    citySlug?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await db.insert(analyticsEvents).values({
    eventName: input.eventName,
    userId: input.userId ?? null,
    citySlug: input.citySlug ?? null,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? {},
  });
}

export interface CityExpansionMetricDto {
  cityId: string;
  name: string;
  slug: string;
  state: string;
  isActive: boolean;
  isDefault: boolean;
  localityCount: number;
  publishedEventsCount: number;
  realPublishedEventsCount: number;
  verifiedOrganizersCount: number;
  realVerifiedOrganizersCount: number;
  verifiedVenuesCount: number;
  realVerifiedVenuesCount: number;
  confirmedBookingsCount: number;
  realConfirmedBookingsCount: number;
  launchStatusLabel: "Active Launch City" | "Expansion Ready (Pre-Launch)";
}

export interface GrowthAnalyticsDashboardDto {
  pilotSnapshot: {
    pilotNonDemoUsers: number;
    pilotLiveEventsCount: number;
    pilotVerifiedOrganisersCount: number;
    pilotVerifiedVenuesCount: number;
    pilotConfirmedBookingsCount: number;
    excludedSampleEventsCount: number;
    excludedDemoUsersCount: number;
  };
  summary: {
    totalRegisteredUsers: number;
    realNonDemoUsers: number;
    newRegistrationsLast30d: number;
    activeUsersLast30d: number;
    confirmedBookingsTotal: number;
    repeatBookersCount: number;
    repeatBookingRatePercent: number;
    referralsAttributed: number;
    referralsQualified: number;
    referralConversionRatePercent: number;
    groupPlansTotal: number;
    groupPlanParticipantsTotal: number;
    experienceSharesCount: number;
    savedItemsTotal: number;
    savedToBookingUsersCount: number;
    savedToBookingRatePercent: number;
    organisersTotal: number;
    venuesTotal: number;
  };
  cityMetrics: CityExpansionMetricDto[];
  eventCatalog: typeof ANALYTICS_EVENT_CATALOG;
}

/**
 * Computes strictly authentic growth, retention, and multi-city expansion metrics from database records.
 */
export async function getGrowthAnalyticsDashboard(
  db: AppDatabase,
): Promise<GrowthAnalyticsDashboardDto> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);

  const [
    userRows,
    recentSessionUsers,
    confirmedBookings,
    referralRows,
    groupPlanRows,
    groupPartRows,
    shareEventsCount,
    savedRows,
    cityRows,
    locRows,
    evRows,
    orgRows,
    venueRows,
  ] = await Promise.all([
    db
      .select({
        id: users.id,
        isDemoAccount: users.isDemoAccount,
        createdAt: users.createdAt,
      })
      .from(users),
    db
      .selectDistinct({ userId: sessions.userId })
      .from(sessions)
      .where(gte(sessions.createdAt, thirtyDaysAgo)),
    db
      .select({
        id: bookings.id,
        userId: bookings.userId,
        eventId: bookings.eventId,
      })
      .from(bookings)
      .where(eq(bookings.status, "confirmed")),
    db.select({ status: referrals.status }).from(referrals),
    db.select({ id: groupPlans.id, status: groupPlans.status }).from(groupPlans),
    db
      .select({ id: groupPlanParticipants.id })
      .from(groupPlanParticipants)
      .where(eq(groupPlanParticipants.rsvpStatus, "going")),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(analyticsEvents)
      .where(eq(analyticsEvents.eventName, "experience_shared")),
    db
      .select({
        userId: savedItems.userId,
        itemType: savedItems.itemType,
        itemId: savedItems.itemId,
      })
      .from(savedItems),
    db.select().from(cities),
    db.select({ cityId: localities.cityId }).from(localities),
    db
      .select({
        id: events.id,
        cityId: events.cityId,
        status: events.status,
        isDemoContent: events.isDemoContent,
      })
      .from(events),
    db
      .select({
        id: organizers.id,
        cityId: organizers.cityId,
        verificationStatus: organizers.verificationStatus,
        isDemoContent: organizers.isDemoContent,
      })
      .from(organizers),
    db
      .select({
        id: venues.id,
        cityId: venues.cityId,
        verificationStatus: venues.verificationStatus,
        isDemoContent: venues.isDemoContent,
      })
      .from(venues)
      .where(ne(venues.verificationStatus, "suspended")),
  ]);

  const demoUserIds = new Set(
    userRows.filter((u) => u.isDemoAccount).map((u) => u.id),
  );
  const demoEventIds = new Set(
    evRows.filter((e) => e.isDemoContent).map((e) => e.id),
  );
  const realUsers = userRows.filter((u) => !u.isDemoAccount);
  const newRegs30d = userRows.filter((u) => u.createdAt >= thirtyDaysAgo).length;

  const bookingsByUser = new Map<string, number>();
  const bookedUserEvents = new Set<string>();
  const bookingsByCityEvent = new Map<string, number>();
  const realBookingsByCity = new Map<string, number>();
  const eventCityMap = new Map(evRows.map((e) => [e.id, e.cityId]));
  let pilotConfirmedBookingsCount = 0;

  for (const b of confirmedBookings) {
    bookingsByUser.set(b.userId, (bookingsByUser.get(b.userId) ?? 0) + 1);
    bookedUserEvents.add(`${b.userId}:${b.eventId}`);
    const cid = eventCityMap.get(b.eventId);
    const isPilotBooking =
      !demoUserIds.has(b.userId) && !demoEventIds.has(b.eventId);
    if (isPilotBooking) {
      pilotConfirmedBookingsCount += 1;
    }
    if (cid) {
      bookingsByCityEvent.set(cid, (bookingsByCityEvent.get(cid) ?? 0) + 1);
      if (isPilotBooking) {
        realBookingsByCity.set(cid, (realBookingsByCity.get(cid) ?? 0) + 1);
      }
    }
  }

  const uniqueBookers = bookingsByUser.size;
  const repeatBookersCount = Array.from(bookingsByUser.values()).filter(
    (c) => c >= 2,
  ).length;
  const repeatBookingRatePercent =
    uniqueBookers > 0
      ? Math.round((repeatBookersCount / uniqueBookers) * 100)
      : 0;

  const referralsAttributed = referralRows.length;
  const referralsQualified = referralRows.filter(
    (r) => r.status === "qualified" || r.status === "reward_granted",
  ).length;
  const referralConversionRatePercent =
    referralsAttributed > 0
      ? Math.round((referralsQualified / referralsAttributed) * 100)
      : 0;

  const savedEventRows = savedRows.filter((s) => s.itemType === "event");
  const savedSavers = new Set(savedEventRows.map((s) => s.userId));
  const convertedSavers = new Set(
    savedEventRows
      .filter((s) => bookedUserEvents.has(`${s.userId}:${s.itemId}`))
      .map((s) => s.userId),
  );
  const savedToBookingRatePercent =
    savedSavers.size > 0
      ? Math.round((convertedSavers.size / savedSavers.size) * 100)
      : 0;

  const cityMetrics: CityExpansionMetricDto[] = cityRows.map((city) => ({
    cityId: city.id,
    name: city.name,
    slug: city.slug,
    state: city.state,
    isActive: city.isActive,
    isDefault: city.isDefault,
    localityCount: locRows.filter((l) => l.cityId === city.id).length,
    publishedEventsCount: evRows.filter(
      (e) =>
        e.cityId === city.id && (e.status === "published" || e.status === "full"),
    ).length,
    realPublishedEventsCount: evRows.filter(
      (e) =>
        e.cityId === city.id &&
        !e.isDemoContent &&
        (e.status === "published" || e.status === "full"),
    ).length,
    verifiedOrganizersCount: orgRows.filter(
      (o) => o.cityId === city.id && o.verificationStatus === "verified",
    ).length,
    realVerifiedOrganizersCount: orgRows.filter(
      (o) =>
        o.cityId === city.id &&
        !o.isDemoContent &&
        o.verificationStatus === "verified",
    ).length,
    verifiedVenuesCount: venueRows.filter(
      (v) => v.cityId === city.id && v.verificationStatus === "verified",
    ).length,
    realVerifiedVenuesCount: venueRows.filter(
      (v) =>
        v.cityId === city.id &&
        !v.isDemoContent &&
        v.verificationStatus === "verified",
    ).length,
    confirmedBookingsCount: bookingsByCityEvent.get(city.id) ?? 0,
    realConfirmedBookingsCount: realBookingsByCity.get(city.id) ?? 0,
    launchStatusLabel: city.isActive
      ? "Active Launch City"
      : "Expansion Ready (Pre-Launch)",
  }));

  const pilotLiveEventsCount = evRows.filter(
    (e) => !e.isDemoContent && (e.status === "published" || e.status === "full"),
  ).length;
  const pilotVerifiedOrganisersCount = orgRows.filter(
    (o) => !o.isDemoContent && o.verificationStatus === "verified",
  ).length;
  const pilotVerifiedVenuesCount = venueRows.filter(
    (v) => !v.isDemoContent && v.verificationStatus === "verified",
  ).length;

  return {
    pilotSnapshot: {
      pilotNonDemoUsers: realUsers.length,
      pilotLiveEventsCount,
      pilotVerifiedOrganisersCount,
      pilotVerifiedVenuesCount,
      pilotConfirmedBookingsCount,
      excludedSampleEventsCount: demoEventIds.size,
      excludedDemoUsersCount: demoUserIds.size,
    },
    summary: {
      totalRegisteredUsers: userRows.length,
      realNonDemoUsers: realUsers.length,
      newRegistrationsLast30d: newRegs30d,
      activeUsersLast30d: recentSessionUsers.length,
      confirmedBookingsTotal: confirmedBookings.length,
      repeatBookersCount,
      repeatBookingRatePercent,
      referralsAttributed,
      referralsQualified,
      referralConversionRatePercent,
      groupPlansTotal: groupPlanRows.length,
      groupPlanParticipantsTotal: groupPartRows.length,
      experienceSharesCount: shareEventsCount[0]?.value ?? 0,
      savedItemsTotal: savedRows.length,
      savedToBookingUsersCount: convertedSavers.size,
      savedToBookingRatePercent,
      organisersTotal: orgRows.length,
      venuesTotal: venueRows.length,
    },
    cityMetrics,
    eventCatalog: ANALYTICS_EVENT_CATALOG,
  };
}
