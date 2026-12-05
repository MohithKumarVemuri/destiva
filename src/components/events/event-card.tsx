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
import { CategoryIconTile } from "@/components/ui/category-badge";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import type {
  EventAvailabilityCode,
  PublicEventCardDto,
} from "@/server/modules/discovery/types";

function getAvailabilityMeta(code: EventAvailabilityCode): {
  badgeClass: string;
  textClass: string;
  Icon: typeof CheckCircle2;
} {
  switch (code) {
    case "available":
      return {
        badgeClass:
          "border-[#C8D8CE] bg-[var(--status-success-bg)] text-[var(--status-success-fg)]",
        textClass: "text-[var(--status-success-fg)]",
        Icon: CheckCircle2,
      };
    case "few_spots_left":
      return {
        badgeClass:
          "border-[#E6CE97] bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]",
        textClass: "text-[var(--status-warning-fg)]",
        Icon: AlertCircle,
      };
    case "request_only":
    case "enquiry_only":
      return {
        badgeClass:
          "border-[#C8D7E2] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]",
        textClass: "text-[var(--status-info-fg)]",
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
        Icon: XCircle,
      };
  }
}

interface EventCardProps {
  event: PublicEventCardDto;
  variant?: "grid" | "list" | "spotlight";
  aspectClassName?: string;
}

export function EventCard({
  event,
  variant = "grid",
  aspectClassName = "aspect-[16/10]",
}: EventCardProps) {
  const { dateLabel, timeRangeLabel } = formatEventSchedule(
    event.startAt,
    event.endAt,
    event.timezone,
  );
  const priceLabel = formatInrPrice(event.priceMode, event.priceAmountInr);
  const availMeta = getAvailabilityMeta(event.availability.code);
  const AvailIcon = availMeta.Icon;
  const categoryName = event.subcategory?.name ?? event.category.name;
  const categorySlug = event.subcategory?.slug ?? event.category.slug;

  if (variant === "spotlight") {
    return (
      <article className="group grid overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)] lg:grid-cols-12">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-muted)] lg:col-span-7 lg:aspect-auto lg:min-h-[300px]">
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
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--bg-secondary)]">
                <CategoryIconTile
                  iconName={event.category.iconName}
                  accentToken={event.category.accentToken}
                />
              </div>
            )}
          </Link>

          {event.isDemoContent ? (
            <span className="pointer-events-none absolute top-3 left-3 rounded-sm bg-[#18211E]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F7F5EF]">
              Sample
            </span>
          ) : null}

          <div className="absolute top-3 right-3">
            <SaveEventButton eventId={event.id} initialSaved={event.isSaved} />
          </div>
        </div>

        <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href={`/categories/${categorySlug}`}
                className="font-heading text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-coral)] hover:underline"
              >
                {categoryName}
              </Link>

              <span
                className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] font-semibold ${availMeta.badgeClass}`}
              >
                <AvailIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                {event.availability.label}
              </span>
            </div>

            <h3 className="mt-3 font-display text-xl font-bold leading-snug text-[var(--text-primary)] sm:text-2xl">
              <Link
                href={`/events/${event.slug}`}
                className="transition-colors hover:text-[var(--brand-primary)]"
              >
                {event.title}
              </Link>
            </h3>

            <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              {event.summary}
            </p>

            <dl className="mt-5 space-y-2 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <CalendarDays
                  className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]"
                  aria-hidden="true"
                />
                <dd className="font-medium text-[var(--text-primary)]">
                  {dateLabel} · {timeRangeLabel}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]"
                  aria-hidden="true"
                />
                <dd className="truncate">
                  <span className="font-medium text-[var(--text-primary)]">
                    {event.venueName}
                  </span>
                  {event.localityName ? ` · ${event.localityName}` : ""}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            <div className="min-w-0">
              <p className="font-display text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {priceLabel}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <span className="truncate">{event.organizer.name}</span>
                {event.organizer.isVerified ? (
                  <BadgeCheck
                    className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]"
                    aria-label="Verified organiser"
                  />
                ) : null}
              </p>
            </div>

            <Link
              href={`/events/${event.slug}`}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              <span>View details</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (variant === "list") {
    return (
      <article className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)] sm:flex-row">
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[var(--bg-muted)] sm:aspect-auto sm:w-56 md:w-64">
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
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full min-h-[150px] w-full items-center justify-center bg-[var(--bg-secondary)]">
                <CategoryIconTile
                  iconName={event.category.iconName}
                  accentToken={event.category.accentToken}
                />
              </div>
            )}
          </Link>

          {event.isDemoContent ? (
            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-sm bg-[#18211E]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F7F5EF]">
              Sample
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <Link
                href={`/categories/${categorySlug}`}
                className="font-heading text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--accent-coral)] hover:underline"
              >
                {categoryName}
              </Link>
              <span className="text-[var(--border-strong)]" aria-hidden="true">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${availMeta.textClass}`}
              >
                <AvailIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                {event.availability.label}
              </span>
            </div>

            <h3 className="font-heading text-base font-bold leading-snug text-[var(--text-primary)] sm:text-lg">
              <Link
                href={`/events/${event.slug}`}
                className="transition-colors hover:text-[var(--brand-primary)]"
              >
                {event.title}
              </Link>
            </h3>

            <p className="line-clamp-1 text-xs text-[var(--text-secondary)] sm:text-sm">
              {event.summary}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays
                  className="h-3.5 w-3.5 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <span>
                  {dateLabel} · {timeRangeLabel}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin
                  className="h-3.5 w-3.5 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <span>
                  {event.venueName}
                  {event.localityName ? `, ${event.localityName}` : ""}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                <span>{event.organizer.name}</span>
                {event.organizer.isVerified ? (
                  <BadgeCheck
                    className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                    aria-label="Verified organiser"
                  />
                ) : null}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
            <div className="sm:text-right">
              <p className="font-display text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {priceLabel}
              </p>
              <p className="text-[11px] capitalize text-[var(--text-muted)]">
                {event.indoorOutdoor !== "unspecified"
                  ? event.indoorOutdoor
                  : "Local experience"}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <SaveEventButton eventId={event.id} initialSaved={event.isSaved} />
              <Link
                href={`/events/${event.slug}`}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-[var(--brand-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)]"
              >
                <span>Details</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)]">
      {/* Crisp Photography Frame */}
      <div
        className={`relative ${aspectClassName} w-full overflow-hidden bg-[var(--bg-muted)]`}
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
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[var(--bg-secondary)]">
              <CategoryIconTile
                iconName={event.category.iconName}
                accentToken={event.category.accentToken}
              />
            </div>
          )}
        </Link>

        {event.isDemoContent ? (
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-sm bg-[#18211E]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F7F5EF]">
            Sample
          </span>
        ) : null}

        <div className="absolute top-2.5 right-2.5">
          <SaveEventButton eventId={event.id} initialSaved={event.isSaved} />
        </div>
      </div>

      {/* Dense Information-Rich Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <Link
            href={`/categories/${categorySlug}`}
            className="truncate font-heading text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--accent-coral)] hover:underline"
          >
            {categoryName}
          </Link>

          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold ${availMeta.badgeClass}`}
          >
            <AvailIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
            {event.availability.label}
          </span>
        </div>

        <h3 className="mt-2 line-clamp-2 font-heading text-[15px] font-bold leading-snug text-[var(--text-primary)]">
          <Link
            href={`/events/${event.slug}`}
            className="transition-colors hover:text-[var(--brand-primary)]"
          >
            {event.title}
          </Link>
        </h3>

        <div className="mt-2.5 space-y-1 text-xs text-[var(--text-secondary)]">
          <p className="flex items-center gap-1.5 truncate">
            <CalendarDays
              className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <span className="truncate font-medium text-[var(--text-primary)]">
              {dateLabel}
            </span>
            <span className="text-[var(--text-muted)]">· {timeRangeLabel}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate">
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <span className="truncate">
              {event.venueName}
              {event.localityName ? ` · ${event.localityName}` : ""}
            </span>
          </p>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tabular-nums text-[var(--text-primary)]">
              {priceLabel}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <span className="truncate">{event.organizer.name}</span>
              {event.organizer.isVerified ? (
                <BadgeCheck
                  className="h-3.5 w-3.5 shrink-0 text-[var(--brand-primary)]"
                  aria-label="Verified organiser"
                />
              ) : null}
            </p>
          </div>

          <Link
            href={`/events/${event.slug}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-secondary)]"
          >
            <span>Details</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
