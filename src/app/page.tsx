import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { CategoryIconTile } from "@/components/ui/category-badge";
import { SectionHeader } from "@/components/ui/section-header";
import { brandConfig } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { getHomeFeedSections } from "@/server/modules/discovery/service";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { getActiveCategoryTree } from "@/server/modules/taxonomy/service";

const FEATURED_HUB_SLUGS = [
  "benz-circle",
  "mg-road",
  "patamata",
  "labbipet",
  "bhavanipuram",
  "moghalrajpuram",
  "governorpet",
  "tadepalli",
];

const NEIGHBOURHOOD_NOTES: Record<string, string> = {
  "benz-circle": "Sports turfs, pickleball courts & evening meetups",
  "mg-road": "Workshops, cafés, open mics & central hangouts",
  patamata: "Indoor badminton halls & community courts",
  labbipet: "Courtyard studios, coffee tastings & live acoustics",
  bhavanipuram: "Krishna riverfront cycling & sunrise routes",
  moghalrajpuram: "Book cafés, board games & student circles",
  governorpet: "Classical arts, heritage stages & auditoriums",
  tadepalli: "Riverside lawns & outdoor weekend gatherings",
};

async function DiscoverContent() {
  await connection();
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

  const activeCityName = selectedCity?.name ?? "Vijayawada";
  const activeCitySlug = selectedCity?.slug ?? brandConfig.defaultCitySlug;
  const feed = await getHomeFeedSections(db, {
    citySlug: activeCitySlug,
    localitySlug: selectedLocality?.slug ?? null,
    savedEventIds: savedIds,
  });

  const env = getServerEnv();
  const isDemoMode = env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production";

  const happeningToday = feed.happeningToday.slice(0, 3);
  const todaySpotlight = happeningToday[0] ?? null;
  const todaySecondary = happeningToday.slice(1, 3);

  const thisWeekend = feed.thisWeekend.slice(0, 3);
  const popularNearYou =
    selectedLocality && feed.nearYou.length > 0
      ? feed.nearYou.slice(0, 4)
      : feed.popular.slice(0, 4);
  const freeExperiences = feed.freeEvents.slice(0, 3);

  const hasAnyListings =
    happeningToday.length > 0 ||
    thisWeekend.length > 0 ||
    popularNearYou.length > 0 ||
    freeExperiences.length > 0;

  const cityLocalities = selectedCity?.localities ?? [];
  const orderedHubs = [
    ...FEATURED_HUB_SLUGS.map((slug) =>
      cityLocalities.find((loc) => loc.slug === slug),
    ).filter((loc): loc is NonNullable<typeof loc> => Boolean(loc)),
    ...cityLocalities.filter(
      (loc) => !FEATURED_HUB_SLUGS.includes(loc.slug),
    ),
  ].slice(0, 8);

  return (
    <div className="space-y-14">
      {/* Editorial Asymmetric Hero */}
      <section className="grid gap-6 border-b border-[var(--border-subtle)] pb-10 lg:grid-cols-12 lg:items-center lg:gap-10">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-secondary)]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[var(--accent-coral)]"
            />
            <span>
              {selectedLocality
                ? `${selectedLocality.name}, ${activeCityName}`
                : `${activeCityName} · Andhra Pradesh`}
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[2.85rem]">
              {selectedLocality
                ? `Curated experiences around ${selectedLocality.name}.`
                : brandConfig.tagline}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              <span className="font-semibold text-[var(--brand-primary)]">
                {brandConfig.supportingLine}
              </span>{" "}
              Box cricket turfs around Benz Circle, open mics off MG Road,
              badminton in Patamata, and riverfront rides across{" "}
              {activeCityName}.
            </p>
          </div>

          {/* Segmented Search & Date Bar */}
          <form
            action="/explore"
            method="GET"
            className="grid gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 sm:grid-cols-12 sm:items-center"
          >
            <label className="relative sm:col-span-6">
              <span className="sr-only">Search experiences, venues, or sports</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                placeholder="Cricket turf, karaoke, filter coffee…"
                className="min-h-[42px] w-full rounded-lg bg-transparent pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </label>

            <label className="relative border-t border-[var(--border-subtle)] pt-1.5 sm:col-span-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2">
              <span className="sr-only">Select date window</span>
              <CalendarDays
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <select
                name="date"
                defaultValue=""
                className="min-h-[42px] w-full cursor-pointer rounded-lg bg-transparent pr-2 pl-9 text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
              >
                <option value="">Any date</option>
                <option value="today">Today</option>
                <option value="tomorrow">Tomorrow</option>
                <option value="weekend">This weekend</option>
              </select>
            </label>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[var(--brand-primary)] px-4 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)]"
              >
                Explore
              </button>
            </div>
          </form>

          {/* Compact Editorial Quick Links */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[var(--text-secondary)]">
            <Link
              href="/explore?date=today"
              className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-coral)]" />
              Happening today
            </Link>
            <Link
              href="/explore?date=weekend"
              className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-gold)]" />
              Weekend picks
            </Link>
            <Link
              href="/explore?price=free"
              className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-primary)]" />
              Free experiences
            </Link>
            <Link
              href="/categories/sports"
              className="inline-flex items-center gap-1.5 hover:text-[var(--brand-primary)]"
            >
              Sports &amp; turfs
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Framed Real Vijayawada Photography */}
        <div className="lg:col-span-5">
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
            <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-[var(--bg-muted)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-vijayawada.jpg"
                alt="Prakasam Barrage spanning the Krishna River in Vijayawada"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2 px-1 pt-2.5 pb-1 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                <MapPin
                  className="h-3.5 w-3.5 text-[var(--accent-coral)]"
                  aria-hidden="true"
                />
                Prakasam Barrage &amp; Krishna Riverfront
              </span>
              <span>Vijayawada, AP</span>
            </div>
          </div>
        </div>
      </section>

      {hasAnyListings ? (
        <>
          {/* Section 1: Happening Today (Editorial Spotlight + Secondary) */}
          {todaySpotlight ? (
            <section aria-labelledby="feed-today" className="space-y-5">
              <SectionHeader
                id="feed-today"
                eyebrow="Live Schedule"
                title="Happening today"
                subtitle={`Scheduled across ${activeCityName} today.`}
                actionLabel="View today's lineup"
                actionHref="/explore?date=today"
              />

              <EventCard event={todaySpotlight} variant="spotlight" />

              {todaySecondary.length > 0 ? (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {todaySecondary.map((event) => (
                    <EventCard key={event.id} event={event} variant="list" />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Section 2: This Weekend (Structured 3-Column Editorial Grid) */}
          {thisWeekend.length > 0 ? (
            <section aria-labelledby="feed-weekend" className="space-y-5">
              <SectionHeader
                id="feed-weekend"
                eyebrow="Weekend Curation"
                title="This weekend"
                subtitle="Saturday morning rides, coffee workshops, and Sunday mixers."
                actionLabel="Browse weekend"
                actionHref="/explore?date=weekend"
              />

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {thisWeekend.map((event) => (
                  <EventCard key={event.id} event={event} variant="grid" />
                ))}
              </div>
            </section>
          ) : null}

          {/* Section 3: Popular Near You (Horizontal List Format for Rhythm Variety) */}
          {popularNearYou.length > 0 ? (
            <section aria-labelledby="feed-popular" className="space-y-5">
              <SectionHeader
                id="feed-popular"
                eyebrow={selectedLocality ? "Your Neighbourhood" : "City Pulse"}
                title={
                  selectedLocality
                    ? `Popular around ${selectedLocality.name}`
                    : `Popular near you in ${activeCityName}`
                }
                subtitle={
                  selectedLocality
                    ? `Verified sessions and community gatherings in ${selectedLocality.name}.`
                    : "Most bookmarked sessions across Benz Circle, MG Road, and Patamata."
                }
                actionLabel="Explore all"
                actionHref={
                  selectedLocality
                    ? `/explore?locality=${encodeURIComponent(selectedLocality.slug)}`
                    : "/explore"
                }
              />

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {popularNearYou.map((event) => (
                  <EventCard key={event.id} event={event} variant="list" />
                ))}
              </div>
            </section>
          ) : null}

          {/* Section 4: Free Experiences Band (#E7EDE7 Secondary Surface) */}
          {freeExperiences.length > 0 ? (
            <section
              aria-labelledby="feed-free"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 sm:p-8"
            >
              <SectionHeader
                id="feed-free"
                eyebrow="Open Access"
                title="Free experiences"
                subtitle="Community rides, open mics, and neighbourhood meetups with zero entry fee."
                actionLabel="All free listings"
                actionHref="/explore?price=free"
              />

              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {freeExperiences.map((event) => (
                  <EventCard key={event.id} event={event} variant="grid" />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-secondary)] text-[var(--brand-primary)]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            No published experiences in {activeCityName} yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            {isDemoMode
              ? "Run database seeding or switch neighbourhoods to browse sample listings."
              : "Live experiences appear here as local organisers publish verified listings."}
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
          >
            Browse all categories
          </Link>
        </section>
      )}

      {/* Section 5: Category Discovery Matrix */}
      <section aria-labelledby="categories-heading" className="space-y-5">
        <SectionHeader
          id="categories-heading"
          eyebrow="Browse by Interest"
          title="Category discovery"
          subtitle="From floodlit cricket turfs to filter coffee workshops and classical arts."
          actionLabel="Open full marketplace"
          actionHref="/explore"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {categories.slice(0, 8).map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${encodeURIComponent(cat.slug)}`}
              className="group flex items-start gap-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <CategoryIconTile
                iconName={cat.iconName}
                accentToken={cat.accentToken}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                  {cat.name}
                </p>
                {cat.description ? (
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {cat.description}
                  </p>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 6: Local Neighbourhood Discovery (Vijayawada Hubs) */}
      {orderedHubs.length > 0 ? (
        <section aria-labelledby="neighbourhoods-heading" className="space-y-5">
          <SectionHeader
            id="neighbourhoods-heading"
            eyebrow="Hyperlocal Hubs"
            title={`Explore ${activeCityName} by neighbourhood`}
            subtitle="Jump straight to venues and gatherings in Benz Circle, MG Road, Patamata, and beyond."
            actionLabel="Filter by area"
            actionHref="/explore"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {orderedHubs.map((loc) => {
              const listingCount = feed.localityCounts[loc.slug] ?? 0;
              return (
                <Link
                  key={loc.id}
                  href={`/explore?locality=${encodeURIComponent(loc.slug)}`}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-primary)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-heading text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                        <MapPin
                          className="h-3.5 w-3.5 text-[var(--accent-coral)]"
                          aria-hidden="true"
                        />
                        {loc.name}
                      </span>
                      <span className="rounded-sm bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--brand-primary)]">
                        {listingCount} {listingCount === 1 ? "listing" : "listings"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {NEIGHBOURHOOD_NOTES[loc.slug] ??
                        `Local venues and experiences around ${loc.name}.`}
                    </p>
                  </div>

                  <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)]">
                    Explore area
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-8">
          <div className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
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
      <DiscoverContent />
    </Suspense>
  );
}
