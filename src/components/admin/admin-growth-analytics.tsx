import { Globe2, TrendingUp, Users } from "lucide-react";
import type { GrowthAnalyticsDashboardDto } from "@/server/modules/growth/analytics";

export function AdminGrowthAnalytics({
  analytics,
}: {
  analytics: GrowthAnalyticsDashboardDto;
}) {
  const { pilotSnapshot, pilotFunnel, summary, cityMetrics, eventCatalog } = analytics;

  return (
    <section
      aria-label="Growth, Retention and Multi-City Analytics"
      className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
    >
      <div>
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-[var(--text-primary)]">
          <TrendingUp className="h-5 w-5 text-[var(--accent-coral)]" />
          Growth, Retention &amp; Multi-City Expansion Analytics
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Authentic metrics computed from verified registrations, bookings, referrals, group plans, shares, and city activity.
        </p>
      </div>

      {/* Controlled Vijayawada Pilot Live Scorecard (Strictly Non-Demo) */}
      <div className="rounded-xl border border-[#153D32]/25 bg-[#101317] p-4 text-[#F5F2EB]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
            Vijayawada Pilot Real Activity · Demo &amp; Test Data Excluded
          </p>
          <span className="font-mono-tech text-[10px] text-[var(--text-on-dark-muted)]">
            Excluded: {pilotSnapshot.excludedSampleEventsCount} sample listings ·{" "}
            {pilotSnapshot.excludedDemoUsersCount} demo accounts
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-on-dark-muted)]">
              Pilot Cohort Users
            </p>
            <p className="font-display text-lg font-bold">
              {pilotSnapshot.pilotNonDemoUsers}
            </p>
          </div>
          <div>
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-on-dark-muted)]">
              Real Verified Supply
            </p>
            <p className="font-display text-lg font-bold">
              {pilotSnapshot.pilotVerifiedOrganisersCount} hosts ·{" "}
              {pilotSnapshot.pilotVerifiedVenuesCount} venues
            </p>
          </div>
          <div>
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-on-dark-muted)]">
              Real Live Listings
            </p>
            <p className="font-display text-lg font-bold">
              {pilotSnapshot.pilotLiveEventsCount}
            </p>
          </div>
          <div>
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-on-dark-muted)]">
              Real Pilot Bookings
            </p>
            <p className="font-display text-lg font-bold text-[var(--accent-lime)]">
              {pilotSnapshot.pilotConfirmedBookingsCount}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Registrations / Active
          </p>
          <p className="mt-1 font-display text-xl font-bold">
            {summary.totalRegisteredUsers} ({summary.realNonDemoUsers} real)
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {summary.activeUsersLast30d} active last 30d
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Repeat Booking Rate
          </p>
          <p className="mt-1 font-display text-xl font-bold text-[#153D32]">
            {summary.repeatBookingRatePercent}%
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {summary.repeatBookersCount} repeat · {summary.confirmedBookingsTotal} bookings
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Referral Conversion
          </p>
          <p className="mt-1 font-display text-xl font-bold">
            {summary.referralConversionRatePercent}%
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {summary.referralsQualified} qualified / {summary.referralsAttributed} attributed
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Social &amp; Saved Conversion
          </p>
          <p className="mt-1 font-display text-xl font-bold">
            {summary.savedToBookingRatePercent}%
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {summary.groupPlansTotal} group plans · {summary.experienceSharesCount} shares
          </p>
        </div>
      </div>

      {/* Pilot Funnel & Marketplace Operations KPIs (Non-Demo Real Database Records) */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          Vijayawada Pilot Funnel &amp; Operational Health (Real Records)
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Organiser Verification
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {pilotFunnel.organiserOnboardingCompletionPercent}%
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {pilotFunnel.activeVerifiedOrganisers}/{pilotFunnel.organisersTotal} verified
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Listing Supply
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {pilotFunnel.publishedExperiences} live
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {pilotFunnel.pendingReviewExperiences} review · {pilotFunnel.draftExperiences} draft
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Views &amp; Search Funnel
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {pilotFunnel.listingViewsCount} views
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {pilotFunnel.searchToDetailRatePercent}% from {pilotFunnel.searchImpressionsCount} searches
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Booking Conversion
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {pilotFunnel.detailToBookingRatePercent}% detail→book
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {pilotFunnel.bookingCompletionRatePercent}% complete ({pilotFunnel.bookingsConfirmedCount}/{pilotFunnel.bookingsAttemptedCount})
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Payments &amp; Refunds
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {pilotFunnel.paymentSuccessRatePercent}% paid
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {pilotFunnel.paymentsFailedCount} failed · {pilotFunnel.refundRatePercent}% refunded (₹{pilotFunnel.refundedAmountInr})
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5">
            <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Attendance &amp; Reports
            </p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {pilotFunnel.attendanceRatePercent}% check-in
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {pilotFunnel.ticketsCheckedInCount}/{pilotFunnel.ticketsValidOrAttendedCount} passes · {pilotFunnel.supportReportsOpen} open reports
            </p>
          </div>
        </div>
      </div>

      {/* Multi-City Expansion Readiness Table */}
      <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          <Globe2 className="h-3.5 w-3.5" />
          City-Level Marketplace Status ({summary.organisersTotal} organisers · {summary.venuesTotal} venues)
        </h3>
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">City</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Localities</th>
                <th className="px-3 py-2 text-right">Live Events</th>
                <th className="px-3 py-2 text-right">Verified Hosts / Venues</th>
                <th className="px-3 py-2 text-right">Bookings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {cityMetrics.map((c) => (
                <tr key={c.cityId}>
                  <td className="px-3 py-2 font-semibold">
                    {c.name}, {c.state}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        c.isActive
                          ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {c.launchStatusLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-mono-tech">{c.localityCount}</td>
                  <td className="px-3 py-2 text-right font-mono-tech">
                    {c.realPublishedEventsCount} real ({c.publishedEventsCount} total)
                  </td>
                  <td className="px-3 py-2 text-right font-mono-tech">
                    {c.realVerifiedOrganizersCount} / {c.realVerifiedVenuesCount}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-tech font-bold">
                    {c.realConfirmedBookingsCount} real ({c.confirmedBookingsCount} total)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analytics Event Schema Reference */}
      <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4 text-xs">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold text-[var(--text-primary)]">
          <Users className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
          Instrumented Analytics Event Catalog ({eventCatalog.length} events)
        </summary>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {eventCatalog.map((ev) => (
            <li
              key={ev.eventName}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2"
            >
              <p className="font-mono-tech font-bold text-[var(--text-primary)]">
                {ev.eventName}
              </p>
              <p className="text-[var(--text-secondary)]">{ev.trigger}</p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
