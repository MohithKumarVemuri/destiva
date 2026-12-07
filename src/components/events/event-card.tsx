import {
  AlertCircle,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { SaveEventButton } from "@/components/events/save-event-button";
import { SpatialTiltCard } from "@/components/motion/primitives";
import { CategoryIconTile } from "@/components/ui/category-badge";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import type {
  EventAvailabilityCode,
  PublicEventCardDto,
} from "@/server/modules/discovery/types";

function getAvailabilityMeta(
  code: EventAvailabilityCode,
  tone: "light" | "dark",
): {
  badgeClass: string;
  textClass: string;
  pulse: boolean;
  Icon: typeof CheckCircle2;
} {
  if (tone === "dark") {
    switch (code) {
      case "available":
        return {
          badgeClass:
            "border-[var(--accent-lime)]/35 bg-[var(--accent-lime-soft)] text-[var(--accent-lime)]",
          textClass: "text-[var(--accent-lime)]",
          pulse: true,
          Icon: CheckCircle2,
        };
      case "few_spots_left":
        return {
          badgeClass:
            "border-[var(--accent-coral)]/45 bg-[var(--accent-coral)]/18 text-[#FF9B7D]",
          textClass: "text-[#FF9B7D]",
          pulse: true,
          Icon: AlertCircle,
        };
      case "request_only":
      case "enquiry_only":
        return {
          badgeClass:
            "border-[var(--border-dark-strong)] bg-white/8 text-[var(--text-on-dark)]",
          textClass: "text-[var(--text-on-dark-muted)]",
          pulse: false,
          Icon: Clock,
        };
      case "sold_out":
      case "registration_closed":
      case "cancelled":
      case "completed":
        return {
          badgeClass:
            "border-red-400/35 bg-red-500/15 text-red-200",
          textClass: "text-red-300",
          pulse: false,
          Icon: XCircle,
        };
    }
  }

  switch (code) {
    case "available":
      return {
        badgeClass:
          "border-[#153D32]/20 bg-[#E5EFE8] text-[#153D32]",
        textClass: "text-[#153D32]",
        pulse: true,
        Icon: CheckCircle2,
      };
    case "few_spots_left":
      return {
        badgeClass:
          "border-[#E6CE97] bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]",
        textClass: "text-[var(--status-warning-fg)]",
        pulse: true,
        Icon: AlertCircle,
      };
    case "request_only":
    case "enquiry_only":
      return {
        badgeClass:
          "border-[#C8D7E2] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]",
        textClass: "text-[var(--status-info-fg)]",
        pulse: false,
        Icon: Clock,
      };
    case "sold_out":
    case "registration_closed":
    case "cancelled":
    case "completed":
      return {
        badgeClass:
          "border-[#ECC4B9] bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]",
        textClass: "text-[var(--status-danger-fg)]",
        pulse: false,
        Icon: XCircle,
      };
  }
}

interface EventCardProps {
  event: PublicEventCardDto;
  variant?: "grid" | "list" | "spotlight";
  tone?: "light" | "dark";
  aspectClassName?: string;
}

export function EventCard({
  event,
  variant = "grid",
  tone = "light",
  aspectClassName = "aspect-[16/10]",
}: EventCardProps) {
  const isDark = tone === "dark";
  const { dateLabel, timeRangeLabel } = formatEventSchedule(
    event.startAt,
    event.endAt,
    event.timezone,
  );
  const priceLabel = formatInrPrice(event.priceMode, event.priceAmountInr);
  const availMeta = getAvailabilityMeta(event.availability.code, tone);
  const AvailIcon = availMeta.Icon;
  const categoryName = event.subcategory?.name ?? event.category.name;
  const categorySlug = event.subcategory?.slug ?? event.category.slug;

  const surfaceClasses = isDark
    ? "border-[var(--border-dark)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] hover:border-[var(--border-dark-strong)]"
    : "border-[var(--border-subtle)] bg-[var(--surface-paper)] text-[var(--text-primary)] hover:border-[var(--border-strong)] shadow-xs";

  const mutedText = isDark
    ? "text-[var(--text-on-dark-muted)]"
    : "text-[var(--text-secondary)]";
  const subtleBorder = isDark
    ? "border-[var(--border-dark)]"
    : "border-[var(--border-subtle)]";

  if (variant === "spotlight") {
    return (
      <SpatialTiltCard
        maxTilt={2.5}
        glowColor={
          isDark ? "rgba(201, 243, 106, 0.14)" : "rgba(255, 112, 74, 0.14)"
        }
      >
        <article
          className={`group/card grid overflow-hidden rounded-2xl border transition-colors lg:grid-cols-12 ${surfaceClasses}`}
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#101317] lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
            <Link
              href={`/events/${event.slug}`}
              className="block h-full w-full"
              aria-label={event.title}
            >
              {event.posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.posterUrl}
                  alt={event.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.04]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[var(--surface-slate)]">
                  <CategoryIconTile
                    iconName={event.category.iconName}
                    accentToken={event.category.accentToken}
                  />
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101317]/65 via-transparent to-transparent"
              />
            </Link>

            {event.isDemoContent ? (
              <span className="font-mono-tech pointer-events-none absolute top-3.5 left-3.5 rounded-full border border-white/15 bg-[#101317]/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F5F2EB] backdrop-blur-sm">
                Sample
              </span>
            ) : null}

            <div className="absolute top-3.5 right-3.5 z-20">
              <SaveEventButton
                eventId={event.id}
                initialSaved={event.isSaved}
                tone="dark"
              />
            </div>

            <div className="pointer-events-none absolute bottom-3.5 left-3.5 flex items-center gap-2">
              <span className="font-mono-tech rounded-full border border-white/15 bg-[#101317]/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F5F2EB] backdrop-blur-sm">
                {event.localityName ?? event.cityName}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/categories/${categorySlug}`}
                  className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)] hover:underline"
                >
                  {categoryName}
                </Link>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${availMeta.badgeClass}`}
                >
                  {availMeta.pulse ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                  ) : (
                    <AvailIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  {event.availability.label}
                </span>
              </div>

              <h3 className="mt-4 font-display text-2xl font-bold leading-snug sm:text-[1.65rem]">
                <Link
                  href={`/events/${event.slug}`}
                  className="transition-colors hover:text-[var(--accent-coral)]"
                >
                  {event.title}
                </Link>
              </h3>

              <p className={`mt-3 line-clamp-2 text-sm leading-relaxed ${mutedText}`}>
                {event.summary}
              </p>

              <dl className={`mt-6 space-y-2.5 border-t pt-4 text-xs ${subtleBorder} ${mutedText}`}>
                <div className="flex items-center gap-2">
                  <CalendarDays
                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]"
                    aria-hidden="true"
                  />
                  <dd className="font-mono-tech font-medium">
                    {dateLabel} · {timeRangeLabel}
                  </dd>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime)]"
                    aria-hidden="true"
                  />
                  <dd className="truncate">
                    <span className="font-semibold">{event.venueName}</span>
                    {event.localityName ? ` · ${event.localityName}` : ""}
                  </dd>
                </div>
              </dl>
            </div>

            <div className={`mt-6 flex items-center justify-between gap-3 border-t pt-4 ${subtleBorder}`}>
              <div className="min-w-0">
                <p className="font-mono-tech text-xl font-bold tabular-nums">
                  {priceLabel}
                </p>
                <p className={`flex items-center gap-1 text-[11px] ${mutedText}`}>
                  <span className="truncate">{event.organizer.name}</span>
                  {event.organizer.isVerified ? (
                    <BadgeCheck
                      className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime)]"
                      aria-label="Verified organiser"
                    />
                  ) : null}
                </p>
              </div>

              <Link
                href={`/events/${event.slug}`}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition-all ${
                  isDark
                    ? "bg-[var(--accent-coral)] text-[var(--surface-midnight)] hover:bg-[var(--accent-coral-hover)]"
                    : "bg-[var(--surface-midnight)] text-[var(--text-on-dark)] hover:bg-[var(--accent-coral)] hover:text-[var(--surface-midnight)]"
                }`}
              >
                <span>Explore</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </article>
      </SpatialTiltCard>
    );
  }

  if (variant === "list") {
    return (
      <SpatialTiltCard maxTilt={2.5}>
        <article
          className={`group/card flex flex-col overflow-hidden rounded-2xl border transition-colors sm:flex-row ${surfaceClasses}`}
        >
          <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#101317] sm:aspect-auto sm:w-56 md:w-64">
            <Link
              href={`/events/${event.slug}`}
              className="block h-full w-full"
              aria-label={event.title}
            >
              {event.posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={event.posterUrl}
                  alt={event.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.05]"
                />
              ) : (
                <div className="flex h-full min-h-[150px] w-full items-center justify-center bg-[var(--surface-slate)]">
                  <CategoryIconTile
                    iconName={event.category.iconName}
                    accentToken={event.category.accentToken}
                  />
                </div>
              )}
            </Link>

            {event.isDemoContent ? (
              <span className="font-mono-tech pointer-events-none absolute top-2.5 left-2.5 rounded-full border border-white/15 bg-[#101317]/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F5F2EB]">
                Sample
              </span>
            ) : null}
          </div>

          <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <Link
                  href={`/categories/${categorySlug}`}
                  className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-coral)] hover:underline"
                >
                  {categoryName}
                </Link>
                <span className="opacity-40" aria-hidden="true">
                  /
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${availMeta.textClass}`}
                >
                  {availMeta.pulse ? (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                  ) : (
                    <AvailIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  {event.availability.label}
                </span>
              </div>

              <h3 className="font-heading text-base font-bold leading-snug sm:text-lg">
                <Link
                  href={`/events/${event.slug}`}
                  className="transition-colors hover:text-[var(--accent-coral)]"
                >
                  {event.title}
                </Link>
              </h3>

              <p className={`line-clamp-1 text-xs sm:text-sm ${mutedText}`}>
                {event.summary}
              </p>

              <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs ${mutedText}`}>
                <span className="font-mono-tech inline-flex items-center gap-1.5">
                  <CalendarDays
                    className="h-3.5 w-3.5 text-[var(--accent-coral)]"
                    aria-hidden="true"
                  />
                  <span>
                    {dateLabel} · {timeRangeLabel}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  <span>
                    {event.venueName}
                    {event.localityName ? `, ${event.localityName}` : ""}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 opacity-85">
                  <span>{event.organizer.name}</span>
                  {event.organizer.isVerified ? (
                    <BadgeCheck
                      className={`h-3.5 w-3.5 ${
                        isDark ? "text-[var(--accent-lime)]" : "text-[#153D32]"
                      }`}
                      aria-label="Verified organiser"
                    />
                  ) : null}
                </span>
              </div>
            </div>

            <div
              className={`flex shrink-0 items-center justify-between gap-3 border-t pt-3 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5 ${subtleBorder}`}
            >
              <div className="sm:text-right">
                <p className="font-mono-tech text-lg font-bold tabular-nums">
                  {priceLabel}
                </p>
                <p className={`text-[11px] capitalize ${mutedText}`}>
                  {event.indoorOutdoor !== "unspecified"
                    ? event.indoorOutdoor
                    : "Local experience"}
                </p>
              </div>

              <div className="relative z-20 flex items-center gap-2">
                <SaveEventButton
                  eventId={event.id}
                  initialSaved={event.isSaved}
                  tone={tone}
                />
                <Link
                  href={`/events/${event.slug}`}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isDark
                      ? "bg-[var(--accent-coral)] text-[var(--surface-midnight)] hover:bg-[var(--accent-coral-hover)]"
                      : "bg-[var(--surface-midnight)] text-[var(--text-on-dark)] hover:bg-[var(--accent-coral)] hover:text-[var(--surface-midnight)]"
                  }`}
                >
                  <span>Details</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </article>
      </SpatialTiltCard>
    );
  }

  return (
    <SpatialTiltCard
      maxTilt={4}
      glowColor={
        isDark ? "rgba(201, 243, 106, 0.12)" : "rgba(255, 112, 74, 0.12)"
      }
    >
      <article
        className={`group/card flex h-full flex-col overflow-hidden rounded-2xl border transition-colors ${surfaceClasses}`}
      >
        <div
          className={`relative ${aspectClassName} w-full overflow-hidden bg-[#101317]`}
        >
          <Link
            href={`/events/${event.slug}`}
            className="block h-full w-full"
            aria-label={event.title}
          >
            {event.posterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={event.posterUrl}
                alt={event.title}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.06]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--surface-slate)]">
                <CategoryIconTile
                  iconName={event.category.iconName}
                  accentToken={event.category.accentToken}
                />
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101317]/55 via-transparent to-transparent"
            />
          </Link>

          {event.isDemoContent ? (
            <span className="font-mono-tech pointer-events-none absolute top-3 left-3 rounded-full border border-white/15 bg-[#101317]/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F5F2EB] backdrop-blur-sm">
              Sample
            </span>
          ) : null}

          <div className="absolute top-3 right-3 z-20">
            <SaveEventButton
              eventId={event.id}
              initialSaved={event.isSaved}
              tone="dark"
            />
          </div>

          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md ${
                isDark
                  ? availMeta.badgeClass
                  : "border-white/20 bg-[#101317]/80 text-[#F5F2EB]"
              }`}
            >
              {availMeta.pulse ? (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-lime)]" />
              ) : null}
              {event.availability.label}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <Link
              href={`/categories/${categorySlug}`}
              className="font-mono-tech truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-coral)] hover:underline"
            >
              {categoryName}
            </Link>
            {event.localityName ? (
              <span className={`font-mono-tech truncate text-[10px] ${mutedText}`}>
                {event.localityName}
              </span>
            ) : null}
          </div>

          <h3 className="mt-2 line-clamp-2 font-heading text-[16px] font-bold leading-snug">
            <Link
              href={`/events/${event.slug}`}
              className="transition-colors hover:text-[var(--accent-coral)]"
            >
              {event.title}
            </Link>
          </h3>

          <div className={`mt-3 space-y-1.5 text-xs ${mutedText}`}>
            <p className="font-mono-tech flex items-center gap-1.5 truncate text-[11px]">
              <CalendarDays
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]"
                aria-hidden="true"
              />
              <span className="truncate font-medium">
                {dateLabel} · {timeRangeLabel}
              </span>
            </p>
            <p className="flex items-center gap-1.5 truncate">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 opacity-75"
                aria-hidden="true"
              />
              <span className="truncate">{event.venueName}</span>
            </p>
          </div>

          <div
            className={`mt-auto flex items-center justify-between gap-2 border-t pt-3.5 ${subtleBorder}`}
          >
            <div className="min-w-0">
              <p className="font-mono-tech text-base font-bold tabular-nums">
                {priceLabel}
              </p>
              <p className={`flex items-center gap-1 text-[11px] ${mutedText}`}>
                <span className="truncate">{event.organizer.name}</span>
                {event.organizer.isVerified ? (
                  <BadgeCheck
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isDark ? "text-[var(--accent-lime)]" : "text-[#153D32]"
                    }`}
                    aria-label="Verified organiser"
                  />
                ) : null}
              </p>
            </div>

            <Link
              href={`/events/${event.slug}`}
              className={`relative z-20 inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                isDark
                  ? "border-[var(--border-dark-strong)] bg-[#101317] text-[var(--text-on-dark)] hover:border-[var(--accent-lime)] hover:text-[var(--accent-lime)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--surface-midnight)] hover:bg-[var(--surface-midnight)] hover:text-[var(--text-on-dark)]"
              }`}
            >
              <span>Details</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    </SpatialTiltCard>
  );
}
