"use client";

import { ArrowUpRight, Compass, Layers, MapPin } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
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
  kanuru: "Campus corridors, indoor sports halls & evening clubs",
};

const LABEL_OFFSETS: Record<string, string> = {
  bhavanipuram: "left-1/2 -top-7 -translate-x-1/2",
  governorpet: "right-6 -top-6",
  moghalrajpuram: "left-6 -top-7",
  "mg-road": "right-6 top-6",
  labbipet: "left-1/2 top-7 -translate-x-1/2",
  "benz-circle": "left-7 -top-7",
  patamata: "left-7 top-3",
  "auto-nagar": "left-1/2 -top-7 -translate-x-1/2",
  kanuru: "left-6 top-5",
  poranki: "right-6 top-5",
  tadepalli: "left-1/2 top-7 -translate-x-1/2",
};

interface VijayawadaAtlasProps {
  cityName: string;
  localities: LocalitySummary[];
  localityCounts: Record<string, number>;
  activeLocalitySlug: string | null;
  verifiedVenueCount?: number;
}

/**
 * Interactive 2.5D spatial coordinate atlas plotting verified database localities
 * using real latitude/longitude bounds (zero invented venues or fake GPS claims).
 */
export function VijayawadaAtlas({
  cityName,
  localities,
  localityCounts,
  activeLocalitySlug,
  verifiedVenueCount = 0,
}: VijayawadaAtlasProps) {
  const prefersReduced = useReducedMotion();
  const [depthMode, setDepthMode] = useState<"2.5d" | "flat">("2.5d");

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
  const minLat = Math.min(...lats) - 0.015;
  const maxLat = Math.max(...lats) + 0.015;
  const minLng = Math.min(...lngs) - 0.018;
  const maxLng = Math.max(...lngs) + 0.018;

  const project = (lat: number, lng: number) => {
    const x = ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * 82 + 9;
    const y = ((maxLat - lat) / Math.max(0.001, maxLat - minLat)) * 72 + 14;
    return { x, y };
  };

  const activeLoc =
    geoLocalities.find((l) => l.slug === selectedSlug) ?? geoLocalities[0];
  const activeCount = localityCounts[activeLoc.slug] ?? 0;
  const totalPublished = Object.values(localityCounts).reduce((a, b) => a + b, 0);
  const useTiltedPlane = depthMode === "2.5d" && !prefersReduced;

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
      {/* Left 7 Columns: Interactive 2.5D Coordinate Canvas */}
      <div className="perspective-stage relative flex min-h-[360px] flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-dark-strong)] bg-[#101317] p-4 sm:min-h-[420px] sm:p-5 lg:col-span-7">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-[var(--border-dark)] bg-[#1A222A] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-lime)]">
              <Compass className="h-3 w-3" aria-hidden="true" />
              {cityName} Coordinate Matrix
            </span>
            <span className="font-mono-tech text-[10px] text-[var(--text-on-dark-muted)]">
              {geoLocalities.length} localities · {verifiedVenueCount} verified venues ·{" "}
              {totalPublished} published events
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDepthMode((m) => (m === "2.5d" ? "flat" : "2.5d"))}
            aria-pressed={depthMode === "2.5d"}
            className="font-mono-tech inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-dark)] bg-[#1A222A] px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)]"
          >
            <Layers className="h-3 w-3 text-[var(--accent-coral)]" aria-hidden="true" />
            {depthMode === "2.5d" ? "2.5D Plane" : "Top-Down"}
          </button>
        </div>

        {/* Plotted Locality Nodes on Restrained 2.5D Coordinate Plane */}
        <div
          className="relative mt-4 h-[270px] w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:h-[310px]"
          style={
            useTiltedPlane
              ? {
                  transform: "rotateX(22deg) scale(0.97)",
                  transformStyle: "preserve-3d",
                }
              : undefined
          }
        >
          <div
            aria-hidden="true"
            className="spatial-grid-bg pointer-events-none absolute inset-0 rounded-lg border border-white/[0.06] bg-[#131920]/70"
          />

          {/* Clear Geographic Zone Guides */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8E9AA5]/75 font-mono-tech"
          >
            <span>West · Riverfront</span>
            <span>Central Hubs</span>
            <span>East Corridor</span>
          </div>
          <span
            aria-hidden="true"
            className="font-mono-tech pointer-events-none absolute bottom-3 left-4 text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-lime)]/55"
          >
            Krishna Riverfront
          </span>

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
              stroke="rgba(255, 112, 74, 0.24)"
              strokeWidth="0.45"
              strokeDasharray="1.5 1.5"
            />
          </svg>

          {geoLocalities.map((loc) => {
            const { x, y } = project(loc.latitude!, loc.longitude!);
            const isSelected = loc.slug === activeLoc.slug;
            const count = localityCounts[loc.slug] ?? 0;
            const labelOffsetClass =
              LABEL_OFFSETS[loc.slug] ?? "left-1/2 top-6 -translate-x-1/2";
            const showAnchorLabel =
              isSelected ||
              loc.slug === "bhavanipuram" ||
              loc.slug === "benz-circle" ||
              loc.slug === "poranki" ||
              loc.slug === "tadepalli" ||
              loc.slug === "gunadala";

            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setSelectedSlug(loc.slug)}
                style={{ left: `${x}%`, top: `${y}%` }}
                className={`group absolute flex min-h-[44px] min-w-[44px] -translate-x-1/2 -translate-y-1/2 items-center justify-center focus:outline-none ${
                  isSelected ? "z-30" : "z-10 hover:z-30 focus-visible:z-30"
                }`}
                aria-label={`${loc.name}${count > 0 ? ` (${count} listings)` : ""}`}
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
                          : "border-white/45 bg-[#202A32]"
                    }`}
                  />
                </span>
                <span
                  className={`font-mono-tech pointer-events-none absolute whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors ${labelOffsetClass} ${
                    isSelected
                      ? "block bg-[var(--accent-lime)] text-[#101317] shadow-md"
                      : showAnchorLabel
                        ? "hidden bg-[#101317]/92 text-[#F5F2EB]/90 group-hover:block group-hover:text-[var(--accent-coral)] sm:block"
                        : "hidden bg-[#101317]/95 text-[#F5F2EB] shadow-md group-hover:block group-focus-visible:block"
                  }`}
                >
                  {loc.name}
                  {count > 0 ? ` (${count})` : ""}
                </span>
              </button>
            );
          })}
        </div>

        {/* Clear Honest Atlas Legend */}
        <div className="relative z-10 mt-3 flex flex-wrap items-center gap-4 border-t border-[var(--border-dark)] pt-3 text-[11px] text-[var(--text-on-dark-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-white/45 bg-[#202A32]" />
            Configured locality
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-coral)]" />
            Has published events
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-lime)]" />
            Selected hub
          </span>
        </div>
      </div>

      {/* Right 5 Columns: Selected Hub Card + Scrollable Hub Selector */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 sm:p-6 lg:col-span-5">
        <motion.div
          key={activeLoc.id}
          initial={prefersReduced ? false : { opacity: 1, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-coral)]">
                Configured City Locality
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#F5F2EB]">
                {activeLoc.name}
              </h3>
            </div>
            <span className="font-mono-tech rounded-md border border-[var(--accent-lime)]/35 bg-[var(--accent-lime-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-lime)]">
              {activeCount} published
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-on-dark-muted)]">
            {NEIGHBOURHOOD_NOTES[activeLoc.slug] ??
              `Verified venues, community sessions, and local events in ${activeLoc.name}.`}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-md border border-[var(--border-dark)] bg-[#1B222A] px-2.5 py-1 text-[11px] text-[var(--text-on-dark-muted)]">
              <MapPin className="h-3 w-3 text-[var(--accent-coral)]" />
              {activeLoc.name} · {cityName}
            </span>
            <span className="font-mono-tech inline-flex items-center rounded-md border border-[var(--border-dark)] bg-[#1B222A] px-2.5 py-1 text-[11px] text-[var(--text-on-dark-muted)]">
              {activeCount > 0 ? "Live inventory" : "Onboarding local hosts"}
            </span>
          </div>

          <Link
            href={`/explore?locality=${encodeURIComponent(activeLoc.slug)}`}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)]"
          >
            <span>Explore {activeLoc.name}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </motion.div>

        <div className="border-t border-[var(--border-dark)] pt-4">
          <p className="font-mono-tech mb-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
            All {cityName} Localities ({geoLocalities.length})
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
            {geoLocalities.map((loc) => {
              const isSelected = loc.slug === activeLoc.slug;
              const count = localityCounts[loc.slug] ?? 0;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => setSelectedSlug(loc.slug)}
                  className={`font-mono-tech inline-flex min-h-[36px] items-center justify-between gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors sm:justify-start ${
                    isSelected
                      ? "bg-[var(--accent-lime)] font-semibold text-[#101317]"
                      : "border border-[var(--border-dark)] bg-[#1B222A] text-[#CBD3DA] hover:border-[var(--accent-coral)]"
                  }`}
                >
                  <span className="truncate">{loc.name}</span>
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
