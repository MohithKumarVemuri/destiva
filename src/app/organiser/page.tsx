import {
  BadgeCheck,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  LayoutGrid,
  MapPin,
  Plus,
  QrCode,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { EventStatusActions } from "@/components/organiser/event-status-actions";
import { OrganiserFinanceLedger } from "@/components/organiser/organiser-finance-ledger";
import { getDb } from "@/db";
import type { EventStatus } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import {
  computeOrganizerProfileCompleteness,
  getOrganizerCommandInsights,
  getOrganizerEvents,
  getOrganizerForUser,
} from "@/server/modules/organiser/service";
import { getOrganizerFinancialLedger } from "@/server/modules/payments/ledger";

const STATUS_BADGES: Record<EventStatus, { label: string; classes: string }> = {
  draft: {
    label: "Draft",
    classes: "bg-[var(--bg-muted)] text-[var(--text-secondary)]",
  },
  pending_review: {
    label: "Pending review",
    classes: "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]",
  },
  published: {
    label: "Published",
    classes: "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]",
  },
  full: {
    label: "Full",
    classes: "bg-[var(--status-info-bg)] text-[var(--status-info-fg)]",
  },
  cancelled: {
    label: "Cancelled",
    classes: "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]",
  },
  completed: {
    label: "Completed",
    classes: "bg-[var(--bg-muted)] text-[var(--text-muted)]",
  },
  rejected: {
    label: "Rejected",
    classes: "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]",
  },
  archived: {
    label: "Archived",
    classes: "bg-[var(--bg-muted)] text-[var(--text-muted)]",
  },
};

const VALID_FILTERS = [
  "all",
  "published",
  "pending_review",
  "draft",
  "cancelled",
] as const;

async function OrganiserContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await connection();
  const [{ user }, params] = await Promise.all([
    requirePageRole(["organiser", "admin"], "/organiser"),
    searchParams,
  ]);

  const db = await getDb();
  await ensureSeeded(db);

  const organizer = await getOrganizerForUser(db, user.userId);
  const statusFilter =
    params.status &&
    (VALID_FILTERS as readonly string[]).includes(params.status)
      ? (params.status as (typeof VALID_FILTERS)[number])
      : "all";

  if (!organizer) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-secondary)] text-[var(--brand-primary)]">
          <LayoutGrid className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-[var(--text-primary)]">
          Complete organiser onboarding
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-secondary)]">
          Set up your organisation name, private contact details, and operating
          neighbourhoods before creating listings.
        </p>
        <Link
          href="/organiser/onboarding"
          className="mt-6 inline-flex min-h-[42px] items-center rounded-md bg-[var(--brand-primary)] px-5 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
        >
          Start onboarding
        </Link>
      </div>
    );
  }

  const isAdmin = user.roles.includes("admin");
  const canPublishDirectly =
    organizer.verificationStatus === "verified" || isAdmin;

  const [events, insights, financeLedger] = await Promise.all([
    getOrganizerEvents(db, organizer.id, statusFilter),
    getOrganizerCommandInsights(db, organizer.id),
    getOrganizerFinancialLedger(db, organizer.id),
  ]);

  const completeness = computeOrganizerProfileCompleteness(organizer);

  return (
    <div className="space-y-6">
      {/* Header & Verification State */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 text-[#F5F2EB] sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Organiser Command Centre
            </span>

            {organizer.verificationStatus === "verified" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-success-fg)]">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified organiser
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-warning-fg)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Verification: {organizer.verificationStatus.replace("_", " ")}
              </span>
            )}

            {organizer.isDemoContent ? (
              <span className="font-mono-tech rounded-full border border-[var(--accent-coral)]/40 bg-[var(--accent-coral)]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-coral)]">
                Sample Organiser Account
              </span>
            ) : null}
          </div>

          <h1 className="font-display text-2xl font-bold text-[#F5F2EB]">
            {organizer.name}
          </h1>
          <p className="text-xs text-[var(--text-on-dark-muted)]">
            {organizer.operatingArea ? `${organizer.operatingArea} · ` : ""}
            {organizer.cityName ?? "Vijayawada"} · Profile completeness{" "}
            <strong className="text-[#F5F2EB]">{completeness.percent}%</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/organiser/onboarding"
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-4 py-2 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-lime)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Profile ({completeness.percent}%)
          </Link>
          <Link
            href="/organiser/events/new"
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[var(--accent-coral)] px-4 py-2 text-xs font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create listing
          </Link>
        </div>
      </div>

      {/* Trust & Profile Completeness Prompt */}
      {completeness.percent < 100 || organizer.verificationStatus !== "verified" ? (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4 sm:flex-row sm:items-center">
          <div className="space-y-1 text-xs">
            <p className="font-bold text-[var(--text-primary)]">
              Trust &amp; Verification Readiness ({completeness.percent}%)
            </p>
            <p className="text-[var(--text-secondary)]">
              {organizer.verificationStatus === "verified"
                ? "Verified status active. Direct publishing is enabled."
                : "Your profile is awaiting admin verification. You can save drafts and submit listings for moderation review."}
              {completeness.missingFields.length > 0
                ? ` Missing profile details: ${completeness.missingFields.join(", ")}.`
                : ""}
            </p>
          </div>
          <Link
            href="/organiser/onboarding"
            className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
          >
            Update details
          </Link>
        </div>
      ) : null}

      {/* Operational KPI & Analytics Summary */}
      <section className="space-y-3" aria-label="Operational insights">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <BarChart3 className="h-4 w-4 text-[var(--accent-coral)]" aria-hidden="true" />
            Operational Insights
          </h2>
          <p className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            Real bookings: {insights.realConfirmedBookings} · Demo bookings:{" "}
            {insights.demoConfirmedBookings}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Active Listings
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {insights.publishedCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {insights.draftCount} drafts · {insights.pendingReviewCount} pending
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Confirmed Passes
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {insights.totalRegistrations}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Across {insights.confirmedBookings} bookings
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Attendance Rate
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#153D32]">
              {insights.attendanceRatePercent}%
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {insights.checkedInCount} checked in via QR/manual
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Cancellation Rate
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {insights.cancellationRatePercent}%
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {insights.cancelledBookings} cancelled bookings
            </p>
          </div>

          <div className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4 lg:col-span-1">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
              Settled Revenue
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
              ₹{insights.settledRevenueInr}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {insights.revenueNote}
            </p>
          </div>
        </div>
      </section>

      <OrganiserFinanceLedger ledger={financeLedger} />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {[
          { key: "all", label: "All listings" },
          { key: "published", label: "Published" },
          { key: "pending_review", label: "Pending review" },
          { key: "draft", label: "Drafts" },
          { key: "cancelled", label: "Cancelled" },
        ].map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={
                tab.key === "all"
                  ? "/organiser"
                  : `/organiser?status=${tab.key}`
              }
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[var(--brand-primary)] text-[var(--text-inverse)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Event List */}
      {events.length > 0 ? (
        <div className="space-y-3">
          {events.map((ev) => {
            const { dateLabel, timeRangeLabel } = formatEventSchedule(
              ev.startAt,
              ev.endAt,
            );
            const badge = STATUS_BADGES[ev.status] ?? STATUS_BADGES.draft;
            const isPublic =
              ev.status === "published" ||
              ev.status === "full" ||
              ev.status === "cancelled";
            const perf = insights.experiencePerformance.find(
              (p) => p.eventId === ev.id,
            );

            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center sm:p-5"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <div className="hidden h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] sm:block">
                    {ev.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ev.posterUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-sm px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        {ev.categoryName} ·{" "}
                        {formatInrPrice(ev.priceMode, ev.priceAmountInr)}
                      </span>
                      {ev.isDemoContent ? (
                        <span className="rounded-sm bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-gold-ink)]">
                          Sample
                        </span>
                      ) : null}
                      <span
                        className={`rounded-sm px-2 py-0.5 text-[10px] font-semibold ${
                          ev.quality.readyForLaunch
                            ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            : "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]"
                        }`}
                        title={
                          ev.quality.missingFields.length > 0
                            ? `Recommended for launch: ${ev.quality.missingFields.join(", ")}`
                            : "All recommended launch fields present"
                        }
                      >
                        Quality {ev.quality.scorePercent}%
                      </span>
                    </div>

                    <h3 className="truncate font-heading text-base font-bold text-[var(--text-primary)]">
                      {ev.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        {dateLabel} · {timeRangeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        {ev.venueName}
                        {ev.localityName ? `, ${ev.localityName}` : ""}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                        <Users className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                        {ev.capacity !== null
                          ? `${ev.registeredCount} / ${ev.capacity} registered`
                          : `${ev.registeredCount} registered`}
                      </span>
                      {perf && perf.checkedInCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[#153D32]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {perf.checkedInCount} checked in ({perf.attendanceRatePercent}%)
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Link
                    href={`/organiser/events/${ev.id}/checkin`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#101317] px-3 py-1.5 text-xs font-bold text-[var(--accent-lime)] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    Start Check-in
                  </Link>

                  <Link
                    href={`/organiser/events/${ev.id}/edit`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  >
                    <Edit3 className="h-3 w-3" aria-hidden="true" />
                    Edit
                  </Link>

                  {isPublic ? (
                    <Link
                      href={`/events/${ev.slug}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-muted)]"
                    >
                      View
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : null}

                  <EventStatusActions
                    eventId={ev.id}
                    currentStatus={ev.status}
                    canPublishDirectly={canPublishDirectly}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
            No events in this view
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Create your first listing as a draft, upload a poster, and submit
            or publish it to Vijayawada discovery.
          </p>
          <Link
            href="/organiser/events/new"
            className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create listing
          </Link>
        </div>
      )}

      <NotificationCenter
        audience="organiser"
        tone="dark"
        title="Booking & Capacity Notifications"
        subtitle="Live alerts for confirmed bookings, cancellations, capacity milestones, and listing updates."
      />
    </div>
  );
}

export default function OrganiserPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="h-48 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        </div>
      }
    >
      <OrganiserContent searchParams={searchParams} />
    </Suspense>
  );
}
