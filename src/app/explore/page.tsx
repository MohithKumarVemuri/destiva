import { ArrowLeft, Compass, Info } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import {
  ExploreFilters,
  type ExploreFilterValues,
} from "@/components/events/explore-filters";
import {
  Reveal,
  StaggerGrid,
  StaggerItem,
} from "@/components/motion/primitives";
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
import { recordAuditLog } from "@/server/modules/audit/service";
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
  if (
    val === "today" ||
    val === "tomorrow" ||
    val === "weekend" ||
    val === "custom"
  ) {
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
  if (
    val === "popular" ||
    val === "soonest" ||
    val === "nearest" ||
    val === "price_asc"
  ) {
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

  await recordAuditLog(db, {
    actorUserId: session?.user.userId ?? null,
    action: "discovery.search",
    targetType: "city",
    metadata: {
      citySlug: selectedCity?.slug ?? brandConfig.defaultCitySlug,
      q: params.q?.trim() || null,
      category: params.category || null,
      locality: activeLocalitySlug || null,
      resultCount: total,
    },
  }).catch(() => {});

  const hasActiveFilters = Boolean(
    params.q?.trim() ||
      params.category ||
      params.locality ||
      params.date ||
      params.from ||
      params.to ||
      (params.price && params.price !== "all") ||
      maxPriceNum !== null ||
      (params.setting && params.setting !== "all") ||
      params.availableOnly === "true",
  );

  return (
    <div className="w-full">
      {/* Compact Midnight Marketplace Header */}
      <section className="spatial-grid-bg border-b border-[var(--border-dark)] bg-[#101317] py-10 text-[#F5F2EB]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-tech rounded-md bg-[var(--accent-lime-soft)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-lime)]">
                City Marketplace
              </span>
              {activeLocalityName ? (
                <span className="font-mono-tech rounded-md border border-[var(--border-dark-strong)] bg-[#202A32] px-2.5 py-0.5 text-[10px] font-semibold text-[#F5F2EB]">
                  {activeLocalityName}
                </span>
              ) : null}
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Explore {selectedCity?.name ?? "Vijayawada"}
            </h1>
            <p className="max-w-2xl text-sm text-[var(--text-on-dark-muted)]">
              Filter local experiences, floodlit turfs, and workshops by
              neighbourhood, schedule, pricing, and live availability.
            </p>
          </div>

          <Link
            href="/"
            className="font-mono-tech inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-lg border border-[var(--border-dark-strong)] bg-[#202A32] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)] hover:text-[var(--accent-lime)] sm:self-auto"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Discover
          </Link>
        </div>
      </section>

      {/* Cloud Editorial Results Workspace */}
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <Reveal>
          <ExploreFilters
            key={JSON.stringify(initialValues)}
            categories={categories}
            localities={selectedCity?.localities ?? []}
            initialValues={initialValues}
            basePath="/explore"
          />
        </Reveal>

        {sortOption === "nearest" && !nearestApplied ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--status-info-bg)] p-3.5 text-xs text-[var(--status-info-fg)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Select a neighbourhood above to rank listings nearest to that
              area. Distance ranking is never estimated without a selected
              locality or coordinates.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-[var(--text-secondary)] sm:text-sm">
            Showing{" "}
            <span className="font-mono-tech font-bold tabular-nums text-[var(--text-primary)]">
              {total}
            </span>{" "}
            {total === 1 ? "experience" : "experiences"}
            {activeLocalityName && sortOption !== "nearest"
              ? ` in ${activeLocalityName}`
              : ""}
          </p>

          {activeLocalityName ? (
            <span className="font-mono-tech rounded-md border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)]">
              Hub: {activeLocalityName}
            </span>
          ) : null}
        </div>

        {events.length > 0 ? (
          viewMode === "list" ? (
            <StaggerGrid className="space-y-4">
              {events.map((event) => (
                <StaggerItem key={event.id}>
                  <EventCard event={event} variant="list" tone="light" />
                </StaggerItem>
              ))}
            </StaggerGrid>
          ) : (
            <StaggerGrid className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <StaggerItem key={event.id}>
                  <EventCard event={event} variant="grid" tone="light" />
                </StaggerItem>
              ))}
            </StaggerGrid>
          )
        ) : !hasActiveFilters ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-8 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-3 lg:col-span-7">
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Vijayawada Launch Cohort · Onboarding Live Hosts
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                  No published experiences are live in {selectedCity?.name ?? "Vijayawada"} yet
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  DESTIVA is onboarding local experience hosts, floodlit turf operators, and community organisers across {selectedCity?.name ?? "Vijayawada"}. Real sessions appear here as soon as hosts publish verified schedules—no placeholder listings are shown.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/organiser/onboarding"
                    className="inline-flex min-h-[42px] items-center rounded-lg bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                  >
                    Host an experience
                  </Link>
                  <Link
                    href={`/cities/${selectedCity?.slug ?? "vijayawada"}`}
                    className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-muted)]"
                  >
                    Explore Vijayawada hubs
                  </Link>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5 lg:col-span-5">
                <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Browse by category
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {categories.slice(0, 8).map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/categories/${cat.slug}`}
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-coral)]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface-paper)] p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#101317] text-[var(--accent-lime)]">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
              {activeLocalityName
                ? `No active experiences in ${activeLocalityName} right now`
                : "No matching experiences found"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
              {activeLocalityName
                ? `Listings in ${activeLocalityName} appear as hosts publish sessions there. Browse nearby areas across ${selectedCity?.name ?? "Vijayawada"} or reset filters.`
                : `Try widening your date window, clearing the neighbourhood filter, or browsing all categories in ${selectedCity?.name ?? "Vijayawada"}.`}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {activeLocalitySlug ? (
                <Link
                  href={`/explore?locality=${encodeURIComponent(activeLocalitySlug)}&sort=nearest`}
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)]"
                >
                  Browse nearby {activeLocalityName}
                </Link>
              ) : null}
              <Link
                href="/explore"
                className="inline-flex min-h-[42px] items-center rounded-lg bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
              >
                Reset all filters
              </Link>
            </div>
          </div>
        )}
      </div>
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
        <div className="space-y-6 bg-[#101317] p-8">
          <div className="mx-auto h-36 max-w-7xl animate-pulse rounded-2xl bg-[#202A32]" />
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl bg-[#202A32]"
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
