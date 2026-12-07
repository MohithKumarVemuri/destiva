"use client";

import { ArrowUpRight, Compass, MapPin } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import type { LocalitySummary } from "@/server/modules/taxonomy/service";

const NEIGHBOURHOOD_NOTES: Record<string, string> = {
  "benz-circle": "Floodlit box cricket, pickleball courts & evening meetups",
  "mg-road": "Workshops, cafés, open mics & central cultural hangouts",
  patamata: "Indoor synthetic badminton halls & community courts",
  labbipet: "Courtyard coffee tastings, creative studios & live acoustics",
  bhavanipuram: "Krishna riverfront sunrise cycling & waterside trails",
  moghalrajpuram: "Book cafés, board game circles & weekend clubs",
  governorpet: "Classical dance stages, theatre & heritage auditoriums",
  tadepalli: "Riverside lawns & golden-hour outdoor gatherings",
  poranki: "Weekend sports arenas & community drives",
  "auto-nagar": "Motorsport meets & maker spaces",
};

const LABEL_OFFSETS: Record<string, string> = {
  bhavanipuram: "left-1/2 -top-7 -translate-x-1/2",
  governorpet: "left-1/2 -top-7 -translate-x-1/2",
  moghalrajpuram: "right-3 top-4",
  "mg-road": "left-1/2 -top-7 -translate-x-1/2",
  labbipet: "left-1/2 top-5 -translate-x-1/2",
  "benz-circle": "left-3 -top-7",
  patamata: "left-1/2 top-5 -translate-x-1/2",
  "auto-nagar": "left-1/2 -top-7 -translate-x-1/2",
  poranki: "left-1/2 top-5 -translate-x-1/2",
  tadepalli: "left-1/2 top-5 -translate-x-1/2",
};

interface VijayawadaAtlasProps {
  cityName: string;
  localities: LocalitySummary[];
  localityCounts: Record<string, number>;
  activeLocalitySlug: string | null;
}

/**
 * Interactive spatial coordinate atlas plotting verified database localities
 * using real latitude/longitude bounds (zero invented venues or fake GPS claims).
 */
export function VijayawadaAtlas({
  cityName,
  localities,
  localityCounts,
  activeLocalitySlug,
}: VijayawadaAtlasProps) {
  const geoLocalities = localities.filter(
    (loc) =>
      typeof loc.latitude === "number" && typeof loc.longitude === "number",
  );

  const initialSlug =
    activeLocalitySlug &&
    geoLocalities.some((l) => l.slug === activeLocalitySlug)
      ? activeLocalitySlug
      : (geoLocalities.find((l) => (localityCounts[l.slug] ?? 0) > 0)?.slug ??
        geoLocalities[0]?.slug ??
        null);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug);

  if (geoLocalities.length === 0) {
    return null;
  }

  const lats = geoLocalities.map((l) => l.latitude!);
  const lngs = geoLocalities.map((l) => l.longitude!);
  const minLat = Math.min(...lats) - 0.012;
  const maxLat = Math.max(...lats) + 0.012;
  const minLng = Math.min(...lngs) - 0.015;
  const maxLng = Math.max(...lngs) + 0.015;

  const project = (lat: number, lng: number) => {
    const x = ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * 84 + 8;
    const y = ((maxLat - lat) / Math.max(0.001, maxLat - minLat)) * 74 + 12;
    return { x, y };
  };

  const activeLoc =
    geoLocalities.find((l) => l.slug === selectedSlug) ?? geoLocalities[0];
  const activeCount = localityCounts[activeLoc.slug] ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
      {/* Left 7 Columns: Interactive Coordinate Canvas */}
      <div className="relative min-h-[340px] overflow-hidden rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 sm:min-h-[400px] lg:col-span-7">
        <div
          aria-hidden="true"
          className="spatial-grid-bg pointer-events-none absolute inset-0 opacity-85"
        />

        {/* Stylized Krishna River Contour Reference */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M 0 68 Q 25 58 48 70 T 100 66"
            fill="none"
            stroke="rgba(201, 243, 106, 0.16)"
            strokeWidth="2.8"
          />
          <path
            d="M 0 68 Q 25 58 48 70 T 100 66"
            fill="none"
            stroke="rgba(255, 112, 74, 0.22)"
            strokeWidth="0.4"
            strokeDasharray="1.5 1.5"
          />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[#202A32]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-lime)]">
            <Compass className="h-3 w-3" aria-hidden="true" />
            {cityName} Spatial Matrix
          </span>
          <span className="font-mono-tech text-[10px] text-[var(--text-on-dark-muted)]">
            Tap a hub pin to inspect
          </span>
        </div>

        {/* Plotted Locality Nodes */}
        <div className="relative mt-6 h-[270px] w-full sm:h-[310px]">
          {geoLocalities.map((loc) => {
            const { x, y } = project(loc.latitude!, loc.longitude!);
            const isSelected = loc.slug === activeLoc.slug;
            const count = localityCounts[loc.slug] ?? 0;
            const labelOffsetClass =
              LABEL_OFFSETS[loc.slug] ?? "left-1/2 top-5 -translate-x-1/2";

            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedSlug(loc.slug)}
                style={{ left: `${x}%`, top: `${y}%` }}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none ${
                  isSelected ? "z-30" : "z-10 hover:z-20"
                }`}
                aria-pressed={isSelected}
              >
                <span className="relative flex items-center justify-center">
                  {isSelected ? (
                    <motion.span
                      layoutId="atlas-active-ring"
                      className="absolute h-8 w-8 rounded-full border border-[var(--accent-lime)] bg-[var(--accent-lime)]/15"
                      transition={{ type: "spring", stiffness: 320, damping: 24 }}
                    />
                  ) : null}
                  <span
                    className={`relative z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-transform group-hover:scale-125 ${
                      isSelected
                        ? "border-[#101317] bg-[var(--accent-lime)] shadow-lg shadow-[#C9F36A]/40"
                        : count > 0
                          ? "border-[#101317] bg-[var(--accent-coral)]"
                          : "border-white/35 bg-[#202A32]"
                    }`}
                  />
                </span>
                <span
                  className={`font-mono-tech pointer-events-none absolute whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${labelOffsetClass} ${
                    isSelected
                      ? "bg-[var(--accent-lime)] text-[#101317] shadow-md"
                      : "bg-[#101317]/90 text-[#F5F2EB]/90 group-hover:text-[var(--accent-coral)]"
                  }`}
                >
                  {loc.name}
                  {count > 0 ? ` (${count})` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right 5 Columns: Selected Hub Card + Scrollable Hub List */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 sm:p-6 lg:col-span-5">
        <motion.div
          key={activeLoc.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-coral)]">
                Selected Neighbourhood
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#F5F2EB]">
                {activeLoc.name}
              </h3>
            </div>
            <span className="font-mono-tech rounded-full border border-[var(--accent-lime)]/35 bg-[var(--accent-lime-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-lime)]">
              {activeCount} {activeCount === 1 ? "listing" : "listings"}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-on-dark-muted)]">
            {NEIGHBOURHOOD_NOTES[activeLoc.slug] ??
              `Verified venues, community sessions, and local events in ${activeLoc.name}.`}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-dark)] bg-[#202A32] px-2.5 py-1 text-[11px] text-[var(--text-on-dark-muted)]">
              <MapPin className="h-3 w-3 text-[var(--accent-coral)]" />
              {activeLoc.latitude?.toFixed(4)}° N, {activeLoc.longitude?.toFixed(4)}° E
            </span>
          </div>

          <Link
            href={`/explore?locality=${encodeURIComponent(activeLoc.slug)}`}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)]"
          >
            <span>Explore {activeLoc.name}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </motion.div>

        <div className="border-t border-[var(--border-dark)] pt-4">
          <p className="font-mono-tech mb-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
            All {cityName} Hubs
          </p>
          <div className="flex flex-wrap gap-1.5">
            {geoLocalities.map((loc) => {
              const isSelected = loc.slug === activeLoc.slug;
              const count = localityCounts[loc.slug] ?? 0;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSelectedSlug(loc.slug)}
                  className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    isSelected
                      ? "bg-[var(--accent-lime)] font-semibold text-[#101317]"
                      : "border border-[var(--border-dark)] bg-[#202A32] text-[#CBD3DA] hover:border-[var(--accent-coral)]"
                  }`}
                >
                  <span>{loc.name}</span>
                  {count > 0 ? <span className="opacity-75">· {count}</span> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
