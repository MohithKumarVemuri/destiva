import { ArrowLeft, Compass, Info } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import {
  ExploreFilters,
  type ExploreFilterValues,
} from "@/components/events/explore-filters";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import type {
  DatePreset,
  DiscoverySortOption,
  IndoorOutdoorFilter,
  PriceFilter,
} from "@/server/modules/discovery/types";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { getActiveCategoryTree } from "@/server/modules/taxonomy/service";

interface ExploreSearchParams {
  q?: string;
  category?: string;
  locality?: string;
  date?: string;
  from?: string;
  to?: string;
  price?: string;
  maxPrice?: string;
  setting?: string;
  availableOnly?: string;
  sort?: string;
  view?: string;
}

function parseDatePreset(val?: string): DatePreset | null {
  if (val === "today" || val === "tomorrow" || val === "weekend" || val === "custom") {
    return val;
  }
  return null;
}

function parsePriceFilter(val?: string): PriceFilter {
  if (val === "free" || val === "paid") return val;
  return "all";
}

function parseSettingFilter(val?: string): IndoorOutdoorFilter {
  if (val === "indoor" || val === "outdoor") return val;
  return "all";
}

function parseSortOption(val?: string): DiscoverySortOption {
  if (val === "soonest" || val === "nearest" || val === "price_asc") {
    return val;
  }
  return "recommended";
}

async function ExploreContent({
  searchParams,
}: {
  searchParams: Promise<ExploreSearchParams>;
}) {
  await connection();
  const params = await searchParams;
  const db = await getDb();
  await ensureSeeded(db);

  const [session, categories] = await Promise.all([
    getCurrentSession(),
    getActiveCategoryTree(db),
  ]);
  const [{ selectedCity, selectedLocality }, savedIds] = await Promise.all([
    resolveActiveLocationContext(db, session),
    getSavedEventIdsForUser(db, session?.user.userId),
  ]);

  const activeLocalitySlug = params.locality ?? selectedLocality?.slug ?? "";
  const sortOption = parseSortOption(params.sort);
  const viewMode: "grid" | "list" = params.view === "list" ? "list" : "grid";
  const maxPriceNum =
    params.maxPrice && /^\d+$/.test(params.maxPrice.trim())
      ? Number(params.maxPrice.trim())
      : null;

  const { events, total, nearestApplied } = await searchPublishedEvents(
    db,
    {
      q: params.q,
      citySlug: selectedCity?.slug ?? brandConfig.defaultCitySlug,
      localitySlug: activeLocalitySlug || null,
      categorySlug: params.category || null,
      datePreset: parseDatePreset(params.date),
      dateFrom: params.from || null,
      dateTo: params.to || null,
      priceMode: parsePriceFilter(params.price),
      maxPrice: maxPriceNum,
      indoorOutdoor: parseSettingFilter(params.setting),
      availableOnly: params.availableOnly === "true",
      sort: sortOption,
    },
    savedIds,
  );

  const initialValues: ExploreFilterValues = {
    q: params.q ?? "",
    category: params.category ?? "",
    locality: activeLocalitySlug,
    date: params.date ?? "",
    from: params.from ?? "",
    to: params.to ?? "",
    price: parsePriceFilter(params.price),
    maxPrice: params.maxPrice ?? "",
    setting: parseSettingFilter(params.setting),
    availableOnly: params.availableOnly === "true",
    sort: sortOption,
    view: viewMode,
  };

  const activeLocalityName = activeLocalitySlug
    ? selectedCity?.localities.find((l) => l.slug === activeLocalitySlug)?.name ??
      activeLocalitySlug
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
            City Marketplace
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Explore {selectedCity?.name ?? "Vijayawada"}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Filter local experiences, sports turfs, and workshops by
            neighbourhood, schedule, pricing, and live availability.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 self-start text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] hover:text-[var(--accent-coral)] sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Discover
        </Link>
      </div>

      <ExploreFilters
        categories={categories}
        localities={selectedCity?.localities ?? []}
        initialValues={initialValues}
        basePath="/explore"
      />

      {sortOption === "nearest" && !nearestApplied ? (
        <div className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--status-info-bg)] p-3.5 text-xs text-[var(--status-info-fg)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Select a neighbourhood above to rank listings nearest to that area.
            Distance ranking is never estimated without a selected locality or
            coordinates.
          </p>
        </div>
      ) : null}

      {/* Result Count & Active Context */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--text-secondary)] sm:text-sm">
          Showing{" "}
          <span className="font-bold tabular-nums text-[var(--text-primary)]">
            {total}
          </span>{" "}
          {total === 1 ? "experience" : "experiences"}
          {activeLocalityName && sortOption !== "nearest"
            ? ` in ${activeLocalityName}`
            : ""}
        </p>

        {activeLocalityName ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
              Neighbourhood: {activeLocalityName}
            </span>
          </div>
        ) : null}
      </div>

      {/* Results Grid or List */}
      {events.length > 0 ? (
        viewMode === "list" ? (
          <div className="space-y-4">
            {events.map((event) => (
              <EventCard key={event.id} event={event} variant="list" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} variant="grid" />
            ))}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-secondary)] text-[var(--brand-primary)]">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            No matching experiences found
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Try widening your date window, clearing the neighbourhood filter, or
            browsing all categories in {selectedCity?.name ?? "Vijayawada"}.
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
          >
            Reset all filters
          </Link>
        </div>
      )}
    </div>
  );
}

export default function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<ExploreSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-36 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]"
              />
            ))}
          </div>
        </div>
      }
    >
      <ExploreContent searchParams={searchParams} />
    </Suspense>
  );
}
