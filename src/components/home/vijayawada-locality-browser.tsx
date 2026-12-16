"use client";

import { ArrowUpRight, MapPin, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { matchLocalityScore } from "@/lib/location/locality-match";
import type { LocalitySummary } from "@/server/modules/taxonomy/service";

interface VijayawadaLocalityBrowserProps {
  cityName: string;
  localities: LocalitySummary[];
  localityCounts: Record<string, number>;
  activeLocalitySlug: string | null;
}

/**
 * Searchable editorial neighbourhood directory for Vijayawada.
 * Replaces raw coordinate matrices with human-readable locality discovery
 * and honest database-derived listing counts.
 */
export function VijayawadaLocalityBrowser({
  cityName,
  localities,
  localityCounts,
  activeLocalitySlug,
}: VijayawadaLocalityBrowserProps) {
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    activeLocalitySlug ?? localities[0]?.slug ?? null,
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return localities;
    return localities
      .map((loc) => ({ loc, score: matchLocalityScore(loc.name, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.loc);
  }, [localities, query]);

  const activeLoc =
    localities.find((l) => l.slug === selectedSlug) ??
    filtered[0] ??
    localities[0] ??
    null;

  if (localities.length === 0) {
    return null;
  }

  const activeCount = activeLoc ? (localityCounts[activeLoc.slug] ?? 0) : 0;

  return (
    <section
      aria-labelledby="neighbourhoods-heading"
      className="border-b border-[#D8D2C8] bg-[#F4F1EA] py-14 text-[#171717] sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left 5 Columns: Editorial Intro + Search Autocomplete */}
          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-2.5">
              <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.16em] text-[#77736D]">
                Localities · {cityName}
              </p>
              <h2
                id="neighbourhoods-heading"
                className="font-display text-3xl leading-[1.06] text-[#171717] sm:text-4xl"
              >
                Explore {cityName} neighbourhoods
              </h2>
              <p className="text-sm leading-relaxed text-[#4B4843]">
                Search across {localities.length} configured neighbourhoods to
                filter upcoming experiences by area.
              </p>
            </div>

            {/* Typing Autocomplete Search */}
            <div className="relative">
              <label htmlFor="home-locality-search" className="sr-only">
                Search {cityName} localities
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#77736D]"
                aria-hidden="true"
              />
              <input
                id="home-locality-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type Benz Circle, MG Road, Patamata…"
                className="min-h-[46px] w-full rounded-lg border border-[#D8D2C8] bg-[#FAF8F4] pr-10 pl-10 text-sm text-[#171717] placeholder:text-[#77736D] focus:border-[#C65336] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear locality search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#77736D] hover:text-[#171717]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* Selected Neighbourhood Summary Card */}
            {activeLoc ? (
              <div className="rounded-xl border border-[#D8D2C8] bg-[#FAF8F4] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C65336]">
                      {cityName} Locality
                    </p>
                    <h3 className="mt-1 font-display text-2xl text-[#171717]">
                      {activeLoc.name}
                    </h3>
                  </div>
                  <span className="font-mono-tech rounded-full border border-[#D8D2C8] bg-[#F4F1EA] px-3 py-1 text-[11px] font-medium text-[#4B4843]">
                    {activeCount === 1
                      ? "1 published"
                      : `${activeCount} published`}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#77736D]">
                  {activeCount > 0
                    ? `Browse verified experiences currently open for booking in ${activeLoc.name}.`
                    : `No published experiences in ${activeLoc.name} yet. Filter Explore or list a venue or gathering here.`}
                </p>
                <div className="mt-4">
                  <Link
                    href={`/explore?locality=${encodeURIComponent(activeLoc.slug)}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#171717] px-5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F4F1EA] transition-colors hover:bg-[#C65336]"
                  >
                    <span>Filter {activeLoc.name}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right 7 Columns: Clean Neighbourhood Index */}
          <div className="lg:col-span-7">
            {filtered.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((loc) => {
                  const isSelected = activeLoc?.slug === loc.slug;
                  const count = localityCounts[loc.slug] ?? 0;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => setSelectedSlug(loc.slug)}
                      className={`group flex min-h-[54px] items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        isSelected
                          ? "border-[#171717] bg-[#171717] text-[#F4F1EA]"
                          : "border-[#D8D2C8] bg-[#FAF8F4] text-[#171717] hover:border-[#171717]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <MapPin
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isSelected ? "text-[#C65336]" : "text-[#77736D]"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-medium">
                          {loc.name}
                        </span>
                      </span>
                      <span
                        className={`font-mono-tech shrink-0 text-[10px] ${
                          isSelected ? "text-[#F4F1EA]/75" : "text-[#77736D]"
                        }`}
                      >
                        {count > 0 ? count : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-[#D8D2C8] bg-[#FAF8F4] p-8 text-center">
                <p className="text-sm font-medium text-[#171717]">
                  No configured locality matched &ldquo;{query}&rdquo;.
                </p>
                <p className="mt-1 text-xs text-[#77736D]">
                  Try Benz Circle, MG Road, Patamata, Labbipet, or Gunadala.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
