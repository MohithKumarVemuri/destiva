"use client";

import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Navigation,
  Radar,
  Share2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { buildTicketWaypointLinks } from "@/lib/maps/links";
import { resolveTicketArtwork } from "@/lib/tickets/artwork";
import type { DigitalTicketDto } from "@/server/modules/bookings/service";

interface SignatureTicketCardProps {
  ticket: DigitalTicketDto;
  totalInBooking: number;
  bookingRef: string;
  event: {
    title: string;
    slug: string;
    startLabel: string;
    timeLabel: string;
    venueName: string;
    address?: string | null;
    cityName?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    mapUrl?: string | null;
    localityLabel: string;
    posterUrl: string | null;
    categoryName: string;
    categorySlug: string;
    organizerName: string;
  };
}

function CategoryMotifOverlay({
  motif,
  color,
}: {
  motif: "pitch" | "waveform" | "contour" | "culinary" | "atelier" | "circle";
  color: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 140"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
      preserveAspectRatio="none"
    >
      {motif === "pitch" ? (
        <g stroke={color} strokeWidth="1" fill="none">
          <rect x="18" y="16" width="324" height="108" rx="8" />
          <line x1="180" y1="16" x2="180" y2="124" />
          <circle cx="180" cy="70" r="24" />
        </g>
      ) : null}
      {motif === "waveform" ? (
        <g stroke={color} strokeWidth="1.5" fill="none">
          <path d="M0 95 Q 45 45, 90 95 T 180 95 T 270 95 T 360 95" />
          <path d="M0 72 Q 45 112, 90 72 T 180 72 T 270 72 T 360 72" opacity="0.6" />
        </g>
      ) : null}
      {motif === "contour" ? (
        <g stroke={color} strokeWidth="1" fill="none">
          <ellipse cx="290" cy="70" rx="110" ry="52" />
          <ellipse cx="290" cy="70" rx="75" ry="34" />
          <ellipse cx="290" cy="70" rx="40" ry="18" />
        </g>
      ) : null}
      {motif === "culinary" ? (
        <g stroke={color} strokeWidth="1.2" fill="none">
          <circle cx="295" cy="70" r="46" />
          <circle cx="295" cy="70" r="32" strokeDasharray="4 4" />
        </g>
      ) : null}
      {motif === "atelier" ? (
        <g stroke={color} strokeWidth="1" fill="none">
          <polygon points="285,18 335,108 235,108" />
          <rect x="24" y="24" width="60" height="60" rx="12" />
        </g>
      ) : null}
      {motif === "circle" ? (
        <g stroke={color} strokeWidth="1.1" fill="none">
          <circle cx="292" cy="70" r="48" />
          <circle cx="256" cy="70" r="30" opacity="0.7" />
        </g>
      ) : null}
    </svg>
  );
}

const STATUS_STYLE = {
  issued: {
    label: "Active Pass",
    badgeClass: "bg-[#C9F36A] text-[#101317]",
    Icon: ShieldCheck,
  },
  checked_in: {
    label: "Checked In",
    badgeClass: "bg-[#153D32] text-[#C9F36A] border border-[#C9F36A]/40",
    Icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-[#4A1C19] text-[#FBCAC5] border border-[#FBCAC5]/30",
    Icon: XCircle,
  },
  expired: {
    label: "Expired",
    badgeClass: "bg-[#2C363F] text-[#CBD3DA]",
    Icon: Clock,
  },
} as const;

export function SignatureTicketCard({
  ticket,
  totalInBooking,
  bookingRef,
  event,
}: SignatureTicketCardProps) {
  const [shared, setShared] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const { theme, artworkUrl } = resolveTicketArtwork(
    event.categorySlug,
    event.posterUrl,
  );
  const waypoint = buildTicketWaypointLinks({
    mapUrl: event.mapUrl,
    latitude: event.latitude,
    longitude: event.longitude,
    venueName: event.venueName,
    address: event.address ?? event.localityLabel,
    cityName: event.cityName,
  });
  const statusMeta = STATUS_STYLE[ticket.status] ?? STATUS_STYLE.issued;
  const StatusIcon = statusMeta.Icon;

  async function handleCopyVenueAddress() {
    const addressLine = [event.venueName, event.address ?? event.localityLabel]
      .filter(Boolean)
      .join(" — ");
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(addressLine);
      }
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 1800);
    } catch {
      // Ignore clipboard permission errors cleanly
    }
  }

  async function handleSharePass() {
    const shareText = `DESTIVA Pass · ${event.title} (${ticket.ticketRef}) at ${event.venueName}`;
    const url = window.location.href;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `${event.title} — DESTIVA Pass`,
          text: shareText,
          url,
        });
        return;
      } catch {
        // Fall through to clipboard
      }
    }

    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      // Ignore cleanly
    }
  }

  return (
    <article
      className="relative mx-auto w-full max-w-md overflow-hidden rounded-[26px] border border-[var(--border-dark-strong)] bg-[#101317] text-[#F5F2EB] shadow-2xl"
      data-testid={`signature-ticket-${ticket.ticketRef}`}
    >
      {/* Artwork Top Hero */}
      <div
        className="relative h-44 overflow-hidden"
        style={{ background: theme.foilGradient }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artworkUrl}
          alt={`${event.title} pass artwork`}
          className="h-full w-full object-cover opacity-55 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101317] via-[#101317]/45 to-transparent" />
        <CategoryMotifOverlay motif={theme.motif} color={theme.accentColor} />

        <div className="absolute inset-x-5 top-4 flex items-center justify-between gap-2">
          <span
            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.09em]"
            style={{
              backgroundColor: theme.accentColor,
              color: theme.accentInk,
            }}
          >
            {theme.passLabel}
          </span>

          <span
            className={`font-mono-tech inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.06em] ${statusMeta.badgeClass}`}
          >
            <StatusIcon className="h-3 w-3" aria-hidden="true" />
            {statusMeta.label}
          </span>
        </div>

        <div className="absolute inset-x-5 bottom-4">
          <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[#CBD3DA]">
            {event.categoryName} · {event.organizerName}
          </p>
          <h3 className="mt-0.5 line-clamp-2 font-display text-xl font-extrabold leading-tight text-[#F5F2EB]">
            {event.title}
          </h3>
        </div>
      </div>

      {/* Main Pass Details */}
      <div className="space-y-4 px-5 pt-4 pb-5">
        {/* Attendee Identity Strip */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-dark)] bg-[#171E25] px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-3">
            {ticket.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ticket.avatarUrl}
                alt={ticket.holderName}
                className="h-10 w-10 shrink-0 rounded-full border border-[var(--border-dark-strong)] object-cover"
              />
            ) : (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold"
                style={{
                  backgroundColor: theme.surfaceTint,
                  color: theme.accentColor,
                  border: `1px solid ${theme.accentColor}44`,
                }}
              >
                {ticket.holderName.slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.08em] text-[var(--text-on-dark-muted)]">
                Pass Holder
              </p>
              <p className="truncate text-sm font-bold text-[#F5F2EB]">
                {ticket.holderName}
              </p>
            </div>
          </div>

          <span className="font-mono-tech shrink-0 rounded-lg border border-[var(--border-dark-strong)] bg-[#101317] px-2.5 py-1 text-[11px] font-semibold text-[#F5F2EB]">
            Pass {ticket.seatIndex} / {totalInBooking}
          </span>
        </div>

        {/* Date & Venue Grid */}
        <div className="grid gap-2.5 text-xs text-[#CBD3DA]">
          <div className="flex items-start gap-2.5">
            <CalendarDays
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: theme.accentColor }}
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-[#F5F2EB]">{event.startLabel}</p>
              <p className="text-[11px] text-[var(--text-on-dark-muted)]">
                {event.timeLabel} IST
              </p>
            </div>
          </div>

          {/* Creative Venue Radar & Google Maps Navigation Pod */}
          <div
            data-testid="ticket-venue-waypoint"
            className="group relative overflow-hidden rounded-2xl border border-[var(--border-dark-strong)] bg-[#141B22] p-3.5"
          >
            {/* Subtle Futuristic Coordinate Grid Overlay */}
            <svg
              aria-hidden="true"
              viewBox="0 0 280 100"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
              preserveAspectRatio="none"
            >
              <g stroke={theme.accentColor} strokeWidth="0.7" fill="none">
                <circle cx="242" cy="36" r="18" />
                <circle cx="242" cy="36" r="34" strokeDasharray="3 3" />
                <circle cx="242" cy="36" r="52" strokeDasharray="2 4" />
                <line x1="0" y1="36" x2="280" y2="36" opacity="0.35" />
                <line x1="242" y1="0" x2="242" y2="100" opacity="0.35" />
              </g>
            </svg>

            <div className="relative space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      <span
                        className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                      <span
                        className="relative inline-flex h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                    </span>
                    <span
                      className="font-mono-tech truncate text-[9px] font-bold uppercase tracking-[0.1em]"
                      style={{ color: theme.accentColor }}
                    >
                      {waypoint.coordinateLabel
                        ? `GPS PIN · ${waypoint.coordinateLabel}`
                        : `VENUE RADAR · ${event.localityLabel}`}
                    </span>
                  </div>

                  <p className="truncate text-sm font-bold text-[#F5F2EB]">
                    {event.venueName}
                  </p>
                  <p className="line-clamp-2 text-[11px] leading-snug text-[var(--text-on-dark-muted)]">
                    {event.address && event.address !== event.venueName
                      ? event.address
                      : event.localityLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyVenueAddress}
                  title="Copy venue address for ride apps"
                  aria-label="Copy venue address"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-dark-strong)] bg-[#101317]/90 text-[#CBD3DA] transition-colors hover:border-[var(--accent-lime)] hover:text-white"
                >
                  {copiedAddress ? (
                    <Check className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={waypoint.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold tracking-[0.03em] transition-transform hover:-translate-y-0.5"
                  style={{
                    backgroundColor: theme.accentColor,
                    color: theme.accentInk,
                  }}
                >
                  <Radar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Open in Google Maps</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href={waypoint.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-dark-strong)] bg-[#101317]/90 px-3 py-1.5 text-[11px] font-semibold text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)]"
                >
                  <Navigation className="h-3 w-3 text-[var(--accent-lime)]" aria-hidden="true" />
                  <span>Route</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Perforated Tear Line */}
      <div className="relative flex items-center justify-between px-4">
        <span
          aria-hidden="true"
          className="-ml-7 h-6 w-6 rounded-full bg-[var(--bg-canvas)]"
        />
        <div className="mx-2 h-px flex-1 border-t border-dashed border-[var(--border-dark-strong)]" />
        <span
          aria-hidden="true"
          className="-mr-7 h-6 w-6 rounded-full bg-[var(--bg-canvas)]"
        />
      </div>

      {/* High-Contrast Programmatic QR Container */}
      <div className="space-y-4 px-5 pt-4 pb-6">
        <div className="relative mx-auto flex w-fit flex-col items-center rounded-2xl bg-[#FFFFFF] p-3.5 shadow-inner">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ticket.qrPngDataUrl}
            alt={`Check-in QR code for ${ticket.ticketRef}`}
            width={184}
            height={184}
            className={`h-[184px] w-[184px] select-none ${
              ticket.status === "cancelled" ? "opacity-30 grayscale" : ""
            }`}
          />
          {ticket.status === "cancelled" ? (
            <span className="font-mono-tech absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-lg bg-[#9F2B24] py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.1em] text-white">
              Void / Cancelled
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-dark)] bg-[#171E25] px-3.5 py-2.5 text-[11px]">
          <div>
            <span className="font-mono-tech block text-[9px] uppercase tracking-[0.08em] text-[var(--text-on-dark-muted)]">
              Ticket Ref
            </span>
            <span className="font-mono-tech font-bold text-[#F5F2EB]">
              {ticket.ticketRef}
            </span>
          </div>
          <div className="text-right">
            <span className="font-mono-tech block text-[9px] uppercase tracking-[0.08em] text-[var(--text-on-dark-muted)]">
              Booking Ref
            </span>
            <span className="font-mono-tech font-semibold text-[#CBD3DA]">
              {bookingRef}
            </span>
          </div>
        </div>

        {ticket.checkedInAt ? (
          <p className="font-mono-tech rounded-xl border border-[#C9F36A]/35 bg-[#153D32]/50 px-3 py-2 text-center text-[11px] font-semibold text-[var(--accent-lime)]">
            Checked in at{" "}
            {new Intl.DateTimeFormat("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            }).format(new Date(ticket.checkedInAt))}{" "}
            IST
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={ticket.qrPngDataUrl}
            download={`${ticket.ticketRef}-destiva-pass.png`}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 text-xs font-semibold text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Save QR
          </a>

          <button
            type="button"
            onClick={handleSharePass}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 text-xs font-semibold text-[#F5F2EB] transition-colors hover:border-[var(--accent-coral)]"
          >
            {shared ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--accent-lime)]" aria-hidden="true" />
                Copied link
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share pass
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
