import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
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
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookExperienceCard } from "@/components/events/book-experience-card";
import { EventCard } from "@/components/events/event-card";
import { EventGallery } from "@/components/events/event-gallery";
import { ReportListingButton } from "@/components/events/report-listing-button";
import { SaveEventButton } from "@/components/events/save-event-button";
import { ShareEventButton } from "@/components/events/share-event-button";
import { GroupPlanCreator } from "@/components/growth/group-plan-creator";
import {
  Reveal,
  SpatialTiltCard,
  StaggerGrid,
  StaggerItem,
} from "@/components/motion/primitives";
import { getCategoryAccentClasses } from "@/components/ui/category-badge";
import { SectionHeader } from "@/components/ui/section-header";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { buildVenueMapLinks } from "@/lib/maps/links";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { getUserActiveBookingForEvent } from "@/server/modules/bookings/service";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import {
  getEventBySlug,
  getRelatedEvents,
} from "@/server/modules/discovery/service";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { recordEventView } from "@/server/modules/growth/retention-loyalty";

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
      <dt className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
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

  if (!event.isDemoContent) {
    const reqHeaders = await headers();
    const referer = reqHeaders.get("referer") ?? "";
    await recordEventView(db, {
      userId: session?.user.userId ?? null,
      eventId: event.id,
      citySlug: event.citySlug,
      fromSearch: referer.includes("/explore"),
    }).catch(() => {});
  }

  const activeBooking = await getUserActiveBookingForEvent(
    db,
    session?.user.userId,
    event.id,
  );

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

  const mapLinks = buildVenueMapLinks({
    mapUrl: event.mapUrl,
    latitude: event.latitude,
    longitude: event.longitude,
    label: `${event.venueName}, ${event.cityName}`,
  });

  const extraGallery = event.media.filter((m) => m.mediaType === "gallery");
  const galleryImages =
    extraGallery.length > 0
      ? extraGallery
      : event.media.filter((m) => m.mediaType === "poster");
  const hasInstructions = Boolean(
    event.includedItems ||
      event.whatToBring ||
      event.ageRestriction ||
      event.eligibilityNotes ||
      event.rulesAndSafety ||
      event.accessibilityDetails,
  );

  const capacityPercent =
    event.capacityReliable &&
    event.capacity !== null &&
    event.capacity > 0 &&
    event.availability.remainingSpots !== null
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((event.capacity - event.availability.remainingSpots) /
                event.capacity) *
                100,
            ),
          ),
        )
      : null;

  return (
    <div className="w-full">
      {/* Midnight Cinema Header Banner */}
      <section className="relative overflow-hidden border-b border-[var(--border-dark)] bg-[#101317] py-10 text-[#F5F2EB] sm:py-12">
        {event.posterUrl ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20 blur-2xl"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.posterUrl}
              alt=""
              className="h-full w-full scale-110 object-cover"
            />
          </div>
        ) : null}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#101317]/75 via-[#101317]/90 to-[#101317]"
        />

        <div className="relative mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-on-dark-muted)]"
          >
            <Link
              href="/explore"
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-lime)] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Explore
            </Link>
            <span aria-hidden="true" className="opacity-40">
              /
            </span>
            <Link
              href={`/categories/${event.category.slug}`}
              className="hover:text-[#F5F2EB]"
            >
              {event.category.name}
            </Link>
            {event.subcategory ? (
              <>
                <span aria-hidden="true" className="opacity-40">
                  /
                </span>
                <Link
                  href={`/categories/${event.subcategory.slug}`}
                  className="hover:text-[#F5F2EB]"
                >
                  {event.subcategory.name}
                </Link>
              </>
            ) : null}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/categories/${event.subcategory?.slug ?? event.category.slug}`}
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${accent.badge}`}
            >
              {event.category.name}
              {event.subcategory ? ` · ${event.subcategory.name}` : ""}
            </Link>
            <span className="font-mono-tech rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-0.5 text-[11px] font-medium text-[#CBD3DA]">
              {EVENT_TYPE_LABELS[event.eventType] ?? "Local activity"}
            </span>
            {event.indoorOutdoor !== "unspecified" ? (
              <span className="font-mono-tech rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-0.5 text-[11px] font-medium capitalize text-[#CBD3DA]">
                {event.indoorOutdoor}
              </span>
            ) : null}
          </div>

          <div className="max-w-4xl space-y-3">
            <h1 className="font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-[#F5F2EB] sm:text-4xl lg:text-[2.75rem]">
              {event.title}
            </h1>
            <p className="text-base leading-relaxed text-[#CBD3DA]">
              {event.summary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Split Editorial Layout */}
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
        {event.isDemoContent ? (
          <div className="flex items-start gap-3 rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] p-4 text-xs text-[var(--accent-gold-ink)]">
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

        {isCancelled ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-5 text-[var(--status-danger-fg)]"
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

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left 8 Columns: Photography, Schedule, Story, Gallery, Policy */}
          <div className="space-y-6 lg:col-span-8">
            <Reveal>
              <article className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] shadow-sm">
                {event.posterUrl ? (
                  <SpatialTiltCard maxTilt={2}>
                    <div className="aspect-[16/9] w-full overflow-hidden bg-[#101317]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={event.posterUrl}
                        alt={event.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </SpatialTiltCard>
                ) : null}

                <div className="p-5 sm:p-8">
                  {/* Key Schedule & Location Summary Grid */}
                  <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 sm:grid-cols-2">
                    <div className="flex items-start gap-3">
                      <CalendarDays
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-coral)]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                          Date &amp; Time
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                          {dateLabel}
                        </p>
                        <p className="font-mono-tech text-xs text-[var(--text-secondary)]">
                          {timeRangeLabel} ({event.timezone})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <MapPin
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-teal)]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                          Venue &amp; Neighbourhood
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                          {event.venueName}
                          {event.localityName ? ` · ${event.localityName}` : ""}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {event.address}
                        </p>
                        {mapLinks ? (
                          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs font-semibold">
                            <a
                              href={mapLinks.googleMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-2.5 py-1 text-[var(--text-primary)] hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral-ink)]"
                            >
                              Google Maps
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                            {mapLinks.appleMapsUrl ? (
                              <a
                                href={mapLinks.appleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-2.5 py-1 text-[var(--text-secondary)] hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral-ink)]"
                              >
                                Apple Maps
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            ) : null}
                            {mapLinks.mapplsUrl ? (
                              <a
                                href={mapLinks.mapplsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-2.5 py-1 text-[var(--text-secondary)] hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral-ink)]"
                              >
                                Mappls India
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            ) : null}
                          </div>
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
            </Reveal>

            <EventGallery
              images={galleryImages}
              eventTitle={event.title}
              locationLabel={`${event.venueName} · ${event.cityName}`}
            />

            {hasInstructions ? (
              <Reveal>
                <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:p-7">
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
              </Reveal>
            ) : null}

            <Reveal>
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[#ECE8DE] p-5 sm:p-7">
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
            </Reveal>
          </div>

          {/* Right 4 Columns: Sticky Midnight Booking Panel & Organiser Card */}
          <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
            <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 text-[#F5F2EB] shadow-xl sm:p-6">
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-dark)] pb-4">
                <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                  Entry Fee
                </span>
                <span className="font-mono-tech text-2xl font-bold tabular-nums text-[var(--accent-lime)]">
                  {priceLabel}
                </span>
              </div>

              {event.feeNotes ? (
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-on-dark-muted)]">
                  {event.feeNotes}
                </p>
              ) : null}

              {/* Honest Availability & Capacity */}
              <div className="mt-4 space-y-3 rounded-xl border border-[var(--border-dark)] bg-[#202A32] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--text-on-dark-muted)]">
                    Status
                  </span>
                  <span className="font-mono-tech font-bold text-[var(--accent-lime)]">
                    {event.availability.label}
                  </span>
                </div>

                {event.capacityReliable && event.capacity !== null ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[var(--text-on-dark-muted)]">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        Remaining spots
                      </span>
                      <span className="font-mono-tech font-semibold tabular-nums text-[#F5F2EB]">
                        {event.availability.remainingSpots ?? 0} of {event.capacity}
                      </span>
                    </div>
                    {capacityPercent !== null ? (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101317]">
                        <div
                          className="h-full rounded-full bg-[var(--accent-coral)] transition-all"
                          style={{ width: `${capacityPercent}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="flex items-start gap-1.5 text-[11px] text-[var(--text-on-dark-muted)]">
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
                  <div className="rounded-xl border border-red-400/35 bg-red-500/15 p-3 text-center text-xs font-semibold text-red-200">
                    Booking unavailable — experience cancelled
                  </div>
                ) : !event.availability.canBook ? (
                  <div className="rounded-xl border border-[var(--border-dark)] bg-[#202A32] p-3 text-center text-xs font-semibold text-[var(--text-on-dark-muted)]">
                    {event.availability.label}
                  </div>
                ) : event.availabilityMode === "enquiry_only" ? (
                  <div className="space-y-2.5 rounded-xl border border-[var(--border-dark)] bg-[#202A32] p-3.5 text-xs text-[#CBD3DA]">
                    <p className="font-semibold text-[#F5F2EB]">
                      Enquiry-based reservation
                    </p>
                    <p>
                      Contact the organiser directly to request passes or
                      confirm seating.
                    </p>
                    {event.supportContact ? (
                      <a
                        href={`mailto:${event.supportContact}?subject=${encodeURIComponent(`Enquiry: ${event.title}`)}`}
                        className="mt-1 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-coral)] px-4 py-2 text-xs font-bold text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)]"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        Enquire via {event.supportContact}
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <BookExperienceCard
                    eventId={event.id}
                    eventSlug={event.slug}
                    priceMode={event.priceMode}
                    priceAmountInr={event.priceAmountInr}
                    availabilityMode={event.availabilityMode}
                    remainingSpots={event.availability.remainingSpots}
                    capacityReliable={event.capacityReliable}
                    isAuthenticated={Boolean(session)}
                    defaultAttendeeName={session?.user.displayName ?? null}
                    hasProfileAvatar={Boolean(session?.user.avatarUrl)}
                    activeBooking={activeBooking}
                  />
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <SaveEventButton
                    eventId={event.id}
                    initialSaved={event.isSaved}
                    variant="pill"
                    tone="dark"
                  />
                  <ShareEventButton
                    eventId={event.id}
                    title={event.title}
                    summary={event.summary}
                    tone="dark"
                  />
                </div>

                {!isCancelled ? (
                  <GroupPlanCreator
                    eventId={event.id}
                    eventSlug={event.slug}
                    eventTitle={event.title}
                    isAuthenticated={Boolean(session)}
                  />
                ) : null}
              </div>
            </div>

            {/* Organiser Verification Card */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Hosted by
                  </p>
                  <h2 className="mt-1 font-heading text-base font-bold text-[var(--text-primary)]">
                    {event.organizer.name}
                  </h2>
                </div>

                {event.organizer.isVerified ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#153D32]/20 bg-[#E5EFE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#153D32]">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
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
                  {event.organizer.isVerified
                    ? "Verified local host"
                    : "Host verification pending"}
                </span>
                {event.supportContact ? (
                  <a
                    href={`mailto:${event.supportContact}`}
                    className="font-semibold text-[var(--accent-coral-ink)] hover:underline"
                  >
                    Contact host
                  </a>
                ) : null}
              </div>

              <div className="mt-3 pt-2 border-t border-[var(--border-subtle)]">
                <ReportListingButton
                  targetType="event"
                  targetId={event.id}
                  returnPath={`/events/${event.slug}`}
                  isAuthenticated={Boolean(session)}
                />
              </div>
            </div>
          </aside>
        </div>

        {/* Related Experiences */}
        {relatedEvents.length > 0 ? (
          <section aria-labelledby="related-experiences" className="space-y-6 pt-4">
            <Reveal>
              <SectionHeader
                id="related-experiences"
                eyebrow="Keep Exploring"
                title={`More experiences in ${event.cityName}`}
                subtitle="Similar sessions and upcoming local gatherings nearby."
                actionLabel="Browse all"
                actionHref="/explore"
              />
            </Reveal>

            <StaggerGrid className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedEvents.map((related) => (
                <StaggerItem key={related.id}>
                  <EventCard event={related} variant="grid" tone="light" />
                </StaggerItem>
              ))}
            </StaggerGrid>
          </section>
        ) : null}
      </div>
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
        <div className="space-y-6 bg-[#101317] p-8">
          <div className="mx-auto h-72 max-w-7xl animate-pulse rounded-2xl bg-[#202A32]" />
          <div className="mx-auto h-48 max-w-7xl animate-pulse rounded-2xl bg-[#202A32]" />
        </div>
      }
    >
      <EventDetailContent params={params} />
    </Suspense>
  );
}
