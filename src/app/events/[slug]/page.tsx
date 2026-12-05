import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Info,
  Mail,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { SaveEventButton } from "@/components/events/save-event-button";
import { ShareEventButton } from "@/components/events/share-event-button";
import { getCategoryAccentClasses } from "@/components/ui/category-badge";
import { SectionHeader } from "@/components/ui/section-header";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import {
  getEventBySlug,
  getRelatedEvents,
} from "@/server/modules/discovery/service";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";

const EVENT_TYPE_LABELS: Record<string, string> = {
  one_time: "One-time experience",
  recurring: "Recurring session",
  sports_slot: "Sports turf / court",
  tournament: "Tournament",
  class_workshop: "Class / workshop",
  meetup: "Community meetup",
  party: "Social / nightlife",
  drive: "Drive / outdoor ride",
  other: "Local activity",
};

function DetailInfoRow({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;
  return (
    <div className="border-t border-[var(--border-subtle)] py-3.5 first:border-t-0 first:pt-0 last:pb-0">
      <dt className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-relaxed text-[var(--text-primary)]">
        {value}
      </dd>
    </div>
  );
}

async function EventDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;

  const db = await getDb();
  await ensureSeeded(db);

  const session = await getCurrentSession();
  const savedIds = await getSavedEventIdsForUser(db, session?.user.userId);
  const event = await getEventBySlug(db, slug, savedIds);

  if (!event) {
    notFound();
  }

  const relatedEvents = await getRelatedEvents(db, {
    excludeEventId: event.id,
    citySlug: event.citySlug,
    categorySlug: event.category.slug,
    localitySlug: event.localitySlug,
    savedEventIds: savedIds,
    limit: 3,
  });

  const { dateLabel, timeRangeLabel } = formatEventSchedule(
    event.startAt,
    event.endAt,
    event.timezone,
  );
  const priceLabel = formatInrPrice(event.priceMode, event.priceAmountInr);
  const accent = getCategoryAccentClasses(event.category.accentToken);
  const isCancelled = event.status === "cancelled";

  const externalMapHref =
    event.mapUrl ??
    (event.latitude !== null && event.longitude !== null
      ? `https://www.openstreetmap.org/?mlat=${event.latitude}&mlon=${event.longitude}#map=16/${event.latitude}/${event.longitude}`
      : null);

  const galleryImages = event.media.filter((m) => m.mediaType === "gallery");
  const hasInstructions = Boolean(
    event.includedItems ||
      event.whatToBring ||
      event.ageRestriction ||
      event.eligibilityNotes ||
      event.rulesAndSafety ||
      event.accessibilityDetails,
  );

  return (
    <div className="space-y-8">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-secondary)]"
      >
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Explore
        </Link>
        <span aria-hidden="true" className="text-[var(--border-strong)]">
          /
        </span>
        <Link
          href={`/categories/${event.category.slug}`}
          className="hover:text-[var(--text-primary)]"
        >
          {event.category.name}
        </Link>
        {event.subcategory ? (
          <>
            <span aria-hidden="true" className="text-[var(--border-strong)]">
              /
            </span>
            <Link
              href={`/categories/${event.subcategory.slug}`}
              className="hover:text-[var(--text-primary)]"
            >
              {event.subcategory.name}
            </Link>
          </>
        ) : null}
      </nav>

      {/* Sample Notice */}
      {event.isDemoContent ? (
        <div className="flex items-start gap-3 rounded-lg border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] p-3.5 text-xs text-[var(--accent-gold-ink)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Sample Vijayawada Listing (Development Preview)
            </p>
            <p className="mt-0.5">
              Seeded demonstration experience for reviewing layout, discovery,
              and schedule clarity — not a live paid checkout.
            </p>
          </div>
        </div>
      ) : null}

      {/* Cancelled Event Notice */}
      {isCancelled ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-5 text-[var(--status-danger-fg)]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="font-heading text-base font-bold">
              This experience has been cancelled
            </h2>
            <p className="text-sm">
              {event.cancellationReason ??
                "The organiser cancelled this listing. Booking and registration actions are closed."}
            </p>
            {event.supportContact ? (
              <p className="pt-1 text-xs font-semibold">
                Support contact: {event.supportContact}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Main Split Editorial Layout */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left 8 Columns: Photography, Overview, Instructions, Policy */}
        <div className="space-y-6 lg:col-span-8">
          <article className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {event.posterUrl ? (
              <div className="aspect-[16/9] w-full bg-[var(--bg-muted)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={event.posterUrl}
                  alt={event.title}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}

            <div className="p-5 sm:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/categories/${event.subcategory?.slug ?? event.category.slug}`}
                  className={`inline-flex items-center rounded-sm border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${accent.badge}`}
                >
                  {event.category.name}
                  {event.subcategory ? ` · ${event.subcategory.name}` : ""}
                </Link>
                <span className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {EVENT_TYPE_LABELS[event.eventType] ?? "Local activity"}
                </span>
                {event.indoorOutdoor !== "unspecified" ? (
                  <span className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[var(--text-secondary)]">
                    {event.indoorOutdoor}
                  </span>
                ) : null}
              </div>

              <h1 className="mt-4 font-display text-2xl font-bold leading-tight tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {event.title}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                {event.summary}
              </p>

              {/* Key Schedule & Location Summary Grid */}
              <div className="mt-6 grid gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <CalendarDays
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Date &amp; Time
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                      {dateLabel}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {timeRangeLabel} ({event.timezone})
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-coral)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Venue &amp; Neighbourhood
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                      {event.venueName}
                      {event.localityName ? ` · ${event.localityName}` : ""}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {event.address}
                    </p>
                    {externalMapHref ? (
                      <a
                        href={externalMapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
                      >
                        Open map coordinates
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="mt-7 space-y-2.5 border-t border-[var(--border-subtle)] pt-6">
                <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                  About this experience
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                  {event.description}
                </p>
              </div>
            </div>
          </article>

          {/* Optional Photo Gallery */}
          {galleryImages.length > 0 ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Photo gallery
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {galleryImages.map((img) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={img.id}
                    src={img.storagePath}
                    alt={img.altText ?? event.title}
                    loading="lazy"
                    className="aspect-[4/3] w-full rounded-lg border border-[var(--border-subtle)] object-cover"
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* Important Instructions */}
          {hasInstructions ? (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7">
              <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                Important instructions &amp; logistics
              </h2>
              <dl className="mt-4">
                <DetailInfoRow
                  label="What is included"
                  value={event.includedItems}
                />
                <DetailInfoRow
                  label="What to bring"
                  value={event.whatToBring}
                />
                <DetailInfoRow
                  label="Age restriction & eligibility"
                  value={[event.ageRestriction, event.eligibilityNotes]
                    .filter(Boolean)
                    .join(" · ")}
                />
                <DetailInfoRow
                  label="Rules & safety guidelines"
                  value={event.rulesAndSafety}
                />
                <DetailInfoRow
                  label="Accessibility"
                  value={event.accessibilityDetails}
                />
              </dl>
            </section>
          ) : null}

          {/* Cancellation Policy & Support */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 sm:p-7">
            <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
              Cancellation policy &amp; support
            </h2>
            <dl className="mt-4">
              <DetailInfoRow
                label="Cancellation & refund terms"
                value={
                  event.cancellationPolicy ??
                  "Standard organiser cancellation rules apply. Contact support prior to start time for assistance."
                }
              />
              <DetailInfoRow
                label="Direct support contact"
                value={event.supportContact}
              />
            </dl>
          </section>
        </div>

        {/* Right 4 Columns: Sticky Booking Panel & Organiser Card */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <span className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Entry Fee
              </span>
              <span className="font-display text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {priceLabel}
              </span>
            </div>

            {event.feeNotes ? (
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                {event.feeNotes}
              </p>
            ) : null}

            {/* Honest Availability & Capacity */}
            <div className="mt-4 space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-secondary)]">
                  Status
                </span>
                <span className="font-bold text-[var(--text-primary)]">
                  {event.availability.label}
                </span>
              </div>

              {event.capacityReliable && event.capacity !== null ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Remaining spots
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {event.availability.remainingSpots ?? 0} of {event.capacity}
                  </span>
                </div>
              ) : (
                <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Live spot counts are shown only when verified capacity is
                    connected.
                  </span>
                </p>
              )}
            </div>

            {/* Primary Booking / Enquiry Action */}
            <div className="mt-5 space-y-3">
              {isCancelled ? (
                <div className="rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-3 text-center text-xs font-semibold text-[var(--status-danger-fg)]">
                  Booking unavailable — experience cancelled
                </div>
              ) : !event.availability.canBook ? (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3 text-center text-xs font-semibold text-[var(--text-secondary)]">
                  {event.availability.label}
                </div>
              ) : event.availabilityMode === "enquiry_only" ? (
                <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--status-info-bg)] p-3.5 text-xs text-[var(--status-info-fg)]">
                  <p className="font-semibold">Enquiry-based reservation</p>
                  <p>
                    Contact the organiser directly to request passes or confirm
                    seating.
                  </p>
                  {event.supportContact ? (
                    <a
                      href={`mailto:${event.supportContact}?subject=${encodeURIComponent(`Enquiry: ${event.title}`)}`}
                      className="mt-1 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)]"
                    >
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      Enquire via {event.supportContact}
                    </a>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-[var(--brand-primary)]/55 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-inverse)]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {event.availabilityMode === "request_only"
                      ? "Request slot (Next sprint)"
                      : "Book spot (Next sprint)"}
                  </button>
                  <p className="text-center text-[11px] text-[var(--text-muted)]">
                    Online checkout activates in the upcoming booking sprint.
                    Save this experience to bookmark it.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <SaveEventButton
                  eventId={event.id}
                  initialSaved={event.isSaved}
                  variant="pill"
                />
                <ShareEventButton title={event.title} summary={event.summary} />
              </div>
            </div>
          </div>

          {/* Organiser Verification Card */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Hosted by
                </p>
                <h2 className="mt-1 font-heading text-base font-bold text-[var(--text-primary)]">
                  {event.organizer.name}
                </h2>
              </div>

              {event.organizer.isVerified ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#C8D8CE] bg-[var(--status-success-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-success-fg)]">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Pending review
                </span>
              )}
            </div>

            {event.organizerDescription ? (
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {event.organizerDescription}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                Verified local host
              </span>
              {event.supportContact ? (
                <a
                  href={`mailto:${event.supportContact}`}
                  className="font-semibold text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
                >
                  Contact host
                </a>
              ) : null}
            </div>
          </div>
        </aside>
      </div>

      {/* Related Experiences */}
      {relatedEvents.length > 0 ? (
        <section aria-labelledby="related-experiences" className="space-y-5 pt-4">
          <SectionHeader
            id="related-experiences"
            eyebrow="Keep Exploring"
            title={`More experiences in ${event.cityName}`}
            subtitle="Similar sessions and upcoming local gatherings nearby."
            actionLabel="Browse all"
            actionHref="/explore"
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedEvents.map((related) => (
              <EventCard key={related.id} event={related} variant="grid" />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="h-48 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
        </div>
      }
    >
      <EventDetailContent params={params} />
    </Suspense>
  );
}
