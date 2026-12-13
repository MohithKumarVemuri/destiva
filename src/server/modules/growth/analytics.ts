import { eq, gte, ne, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  analyticsEvents,
  auditLogs,
  bookings,
  cities,
  events,
  groupPlanParticipants,
  groupPlans,
  localities,
  moderationReports,
  organizers,
  paymentRefunds,
  paymentTransactions,
  referrals,
  savedItems,
  sessions,
  tickets,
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
  pilotFunnel: {
    activeVerifiedOrganisers: number;
    organisersTotal: number;
    organiserOnboardingCompletionPercent: number;
    publishedExperiences: number;
    pendingReviewExperiences: number;
    draftExperiences: number;
    searchImpressionsCount: number;
    listingViewsCount: number;
    viewsFromSearchCount: number;
    searchToDetailRatePercent: number;
    detailToBookingRatePercent: number;
    bookingsAttemptedCount: number;
    bookingsConfirmedCount: number;
    bookingsCancelledCount: number;
    bookingCompletionRatePercent: number;
    cancellationRatePercent: number;
    paymentsCapturedCount: number;
    paymentsFailedCount: number;
    paymentSuccessRatePercent: number;
    refundsCount: number;
    refundedAmountInr: number;
    refundRatePercent: number;
    ticketsValidOrAttendedCount: number;
    ticketsCheckedInCount: number;
    attendanceRatePercent: number;
    supportReportsTotal: number;
    supportReportsOpen: number;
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
    allBookingRows,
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
    viewEventRows,
    searchAuditCount,
    paymentTxRows,
    refundRows,
    ticketRows,
    reportRows,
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
        status: bookings.status,
      })
      .from(bookings),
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
        policyAcceptedAt: organizers.policyAcceptedAt,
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
    db
      .select({
        entityId: analyticsEvents.entityId,
        metadata: analyticsEvents.metadata,
      })
      .from(analyticsEvents)
      .where(eq(analyticsEvents.eventName, "event_viewed")),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(eq(auditLogs.action, "discovery.search")),
    db
      .select({
        status: paymentTransactions.status,
        userId: paymentTransactions.userId,
        eventId: paymentTransactions.eventId,
      })
      .from(paymentTransactions),
    db
      .select({
        bookingId: paymentRefunds.bookingId,
        status: paymentRefunds.status,
        amountInr: paymentRefunds.amountInr,
      })
      .from(paymentRefunds),
    db
      .select({
        status: tickets.status,
        userId: tickets.userId,
        eventId: tickets.eventId,
      })
      .from(tickets),
    db.select({ status: moderationReports.status }).from(moderationReports),
  ]);

  const confirmedBookings = allBookingRows.filter(
    (b) => b.status === "confirmed",
  );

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
  const pilotPendingEventsCount = evRows.filter(
    (e) => !e.isDemoContent && e.status === "pending_review",
  ).length;
  const pilotDraftEventsCount = evRows.filter(
    (e) => !e.isDemoContent && e.status === "draft",
  ).length;
  const nonDemoOrganisers = orgRows.filter((o) => !o.isDemoContent);
  const pilotVerifiedOrganisersCount = nonDemoOrganisers.filter(
    (o) => o.verificationStatus === "verified",
  ).length;
  const pilotVerifiedVenuesCount = venueRows.filter(
    (v) => !v.isDemoContent && v.verificationStatus === "verified",
  ).length;

  const nonDemoBookings = allBookingRows.filter(
    (b) => !demoUserIds.has(b.userId) && !demoEventIds.has(b.eventId),
  );
  const nonDemoCancelledBookingsCount = nonDemoBookings.filter(
    (b) => b.status === "cancelled",
  ).length;

  const nonDemoViewEvents = viewEventRows.filter(
    (v) => !v.entityId || !demoEventIds.has(v.entityId),
  );
  const listingViewsCount = nonDemoViewEvents.length;
  const viewsFromSearchCount = nonDemoViewEvents.filter(
    (v) => v.metadata && (v.metadata as { fromSearch?: boolean }).fromSearch === true,
  ).length;
  const searchImpressionsCount = searchAuditCount[0]?.value ?? 0;

  const nonDemoPayments = paymentTxRows.filter(
    (p) => !demoUserIds.has(p.userId) && !demoEventIds.has(p.eventId),
  );
  const paymentsCapturedCount = nonDemoPayments.filter((p) =>
    ["captured", "partially_refunded", "refunded"].includes(p.status),
  ).length;
  const paymentsFailedCount = nonDemoPayments.filter((p) =>
    ["failed", "expired"].includes(p.status),
  ).length;

  const nonDemoBookingIds = new Set(nonDemoBookings.map((b) => b.id));
  const validRefunds = refundRows.filter(
    (r) =>
      nonDemoBookingIds.has(r.bookingId) &&
      ["requested", "processing", "completed"].includes(r.status),
  );
  const refundedAmountInr = validRefunds.reduce(
    (sum, r) => sum + r.amountInr,
    0,
  );

  const nonDemoTickets = ticketRows.filter(
    (t) =>
      !demoUserIds.has(t.userId) &&
      !demoEventIds.has(t.eventId) &&
      t.status !== "cancelled",
  );
  const ticketsCheckedInCount = nonDemoTickets.filter(
    (t) => t.status === "checked_in",
  ).length;

  const supportReportsOpen = reportRows.filter(
    (r) => r.status === "open" || r.status === "under_review",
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
    pilotFunnel: {
      activeVerifiedOrganisers: pilotVerifiedOrganisersCount,
      organisersTotal: nonDemoOrganisers.length,
      organiserOnboardingCompletionPercent:
        nonDemoOrganisers.length > 0
          ? Math.round(
              (pilotVerifiedOrganisersCount / nonDemoOrganisers.length) * 100,
            )
          : 0,
      publishedExperiences: pilotLiveEventsCount,
      pendingReviewExperiences: pilotPendingEventsCount,
      draftExperiences: pilotDraftEventsCount,
      searchImpressionsCount,
      listingViewsCount,
      viewsFromSearchCount,
      searchToDetailRatePercent:
        searchImpressionsCount > 0
          ? Math.min(
              100,
              Math.round((viewsFromSearchCount / searchImpressionsCount) * 100),
            )
          : 0,
      detailToBookingRatePercent:
        listingViewsCount > 0
          ? Math.min(
              100,
              Math.round((pilotConfirmedBookingsCount / listingViewsCount) * 100),
            )
          : 0,
      bookingsAttemptedCount: nonDemoBookings.length,
      bookingsConfirmedCount: pilotConfirmedBookingsCount,
      bookingsCancelledCount: nonDemoCancelledBookingsCount,
      bookingCompletionRatePercent:
        nonDemoBookings.length > 0
          ? Math.round(
              (pilotConfirmedBookingsCount / nonDemoBookings.length) * 100,
            )
          : 0,
      cancellationRatePercent:
        nonDemoBookings.length > 0
          ? Math.round(
              (nonDemoCancelledBookingsCount / nonDemoBookings.length) * 100,
            )
          : 0,
      paymentsCapturedCount,
      paymentsFailedCount,
      paymentSuccessRatePercent:
        paymentsCapturedCount + paymentsFailedCount > 0
          ? Math.round(
              (paymentsCapturedCount /
                (paymentsCapturedCount + paymentsFailedCount)) *
                100,
            )
          : 0,
      refundsCount: validRefunds.length,
      refundedAmountInr,
      refundRatePercent:
        paymentsCapturedCount > 0
          ? Math.round((validRefunds.length / paymentsCapturedCount) * 100)
          : 0,
      ticketsValidOrAttendedCount: nonDemoTickets.length,
      ticketsCheckedInCount,
      attendanceRatePercent:
        nonDemoTickets.length > 0
          ? Math.round((ticketsCheckedInCount / nonDemoTickets.length) * 100)
          : 0,
      supportReportsTotal: reportRows.length,
      supportReportsOpen,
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
