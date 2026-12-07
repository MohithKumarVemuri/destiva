import { ArrowLeft, BadgeCheck, Clock, MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { VenueSlotPicker } from "@/components/venues/venue-slot-picker";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { buildVenueMapLinks } from "@/lib/maps/links";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  formatIstDate,
  getPublicVenueBySlug,
} from "@/server/modules/venues/service";

async function VenueDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const [{ slug }, db] = await Promise.all([params, getDb()]);
  await ensureSeeded(db);

  const env = getServerEnv();
  const [venue, session] = await Promise.all([
    getPublicVenueBySlug(db, slug, {
      allowDemoContent: env.NODE_ENV !== "production" && env.ENABLE_DEMO_SEED,
    }),
    getCurrentSession(),
  ]);

  if (!venue) notFound();

  const mapLinks = buildVenueMapLinks({
    mapUrl: venue.mapUrl,
    latitude: venue.latitude,
    longitude: venue.longitude,
    label: `${venue.name}, ${venue.cityName}`,
  });

  return (
    <div className="space-y-6">
      <Link
        href="/venues"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Venues &amp; Turfs
      </Link>

      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB]">
        <div className="flex flex-wrap items-center gap-2">
          {venue.verificationStatus === "verified" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-success-fg)]">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified venue
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-warning-fg)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verification: {venue.verificationStatus.replace("_", " ")}
            </span>
          )}
          {venue.isDemoContent ? (
            <span className="font-mono-tech rounded-full bg-[var(--accent-coral)]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-coral)]">
              Sample Venue Listing
            </span>
          ) : null}
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
          {venue.name}
        </h1>
        {venue.description ? (
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-on-dark-muted)]">
            {venue.description}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#CBD3DA]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
            {venue.address}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
            {venue.operatingHours.open}–{venue.operatingHours.close} IST (
            {venue.operatingHours.days.join(", ")})
          </span>
        </div>

        {mapLinks ? (
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            {mapLinks.googleMapsUrl ? (
              <a
                href={mapLinks.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-1 text-[#F5F2EB] hover:border-[var(--accent-lime)]"
              >
                Google Maps
              </a>
            ) : null}
            {mapLinks.appleMapsUrl ? (
              <a
                href={mapLinks.appleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-1 text-[#F5F2EB] hover:border-[var(--accent-lime)]"
              >
                Apple Maps
              </a>
            ) : null}
            {mapLinks.mapplsUrl ? (
              <a
                href={mapLinks.mapplsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-1 text-[#F5F2EB] hover:border-[var(--accent-lime)]"
              >
                Mappls India
              </a>
            ) : null}
          </div>
        ) : null}
      </div>

      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
              Live Slot Availability
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Conflict-checked hourly slots. Fee settled at venue desk unless noted.
            </p>
          </div>
          {venue.cancellationPolicy ? (
            <p className="text-xs text-[var(--text-muted)]">
              Policy: {venue.cancellationPolicy}
            </p>
          ) : null}
        </div>

        <VenueSlotPicker
          venueSlug={venue.slug}
          facilities={venue.facilities}
          todayIst={formatIstDate(new Date())}
          isAuthenticated={Boolean(session)}
        />
      </section>
    </div>
  );
}

export default function PublicVenueDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <VenueDetailContent params={params} />
    </Suspense>
  );
}
