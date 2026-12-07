import { ArrowUpRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { CinematicHero } from "@/components/home/cinematic-hero";
import { VijayawadaAtlas } from "@/components/home/vijayawada-atlas";
import {
  Reveal,
  SpatialTiltCard,
  StaggerGrid,
  StaggerItem,
} from "@/components/motion/primitives";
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

  const happeningNow = feed.happeningToday.slice(0, 3);
  const todaySpotlight = happeningNow[0] ?? feed.popular[0] ?? null;
  const todaySecondary = happeningNow.slice(1, 3);

  const thisWeekend = feed.thisWeekend.slice(0, 3);
  const sportsItems = feed.sportsAndTurfs.slice(0, 3);
  const nightlifeItems = feed.musicAndNightlife.slice(0, 3);
  const communityOutdoorItems = feed.communityAndOutdoor.slice(0, 3);
  const hiddenGems = (
    feed.freeEvents.length > 0
      ? feed.freeEvents
      : selectedLocality && feed.nearYou.length > 0
        ? feed.nearYou
        : feed.popular
  ).slice(0, 3);

  const totalLiveCount = Object.values(feed.localityCounts).reduce(
    (sum, n) => sum + n,
    0,
  );
  const hasAnyListings =
    happeningNow.length > 0 ||
    thisWeekend.length > 0 ||
    feed.popular.length > 0 ||
    feed.freeEvents.length > 0;

  return (
    <div className="w-full">
      {/* ACT 1 — Cinematic Midnight Hero */}
      <CinematicHero
        cityName={activeCityName}
        localityName={selectedLocality?.name ?? null}
        totalLiveCount={totalLiveCount}
        featuredEvent={todaySpotlight}
      />

      {hasAnyListings ? (
        <>
          {/* ACT 2 — Happening Now (Dark Asymmetric Spotlight) */}
          {todaySpotlight ? (
            <section
              aria-labelledby="feed-today"
              className="border-b border-[var(--border-dark)] bg-[#101317] py-14 text-[#F5F2EB] sm:py-16"
            >
              <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
                <Reveal>
                  <SectionHeader
                    id="feed-today"
                    indexLabel="01"
                    eyebrow="Live Schedule"
                    title="Happening now"
                    subtitle={`Immediate sessions and gatherings active across ${activeCityName}.`}
                    actionLabel="View today's lineup"
                    actionHref="/explore?date=today"
                    tone="dark"
                  />
                </Reveal>

                <Reveal delay={0.08}>
                  <EventCard
                    event={todaySpotlight}
                    variant="spotlight"
                    tone="dark"
                  />
                </Reveal>

                {todaySecondary.length > 0 ? (
                  <StaggerGrid className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {todaySecondary.map((event) => (
                      <StaggerItem key={event.id}>
                        <EventCard event={event} variant="list" tone="dark" />
                      </StaggerItem>
                    ))}
                  </StaggerGrid>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* ACT 3 — This Weekend (Cloud Editorial Contrast Shift) */}
          {thisWeekend.length > 0 ? (
            <section
              aria-labelledby="feed-weekend"
              className="editorial-grid-bg border-b border-[var(--border-subtle)] bg-[var(--surface-cloud)] py-14 sm:py-18"
            >
              <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
                <Reveal>
                  <SectionHeader
                    id="feed-weekend"
                    indexLabel="02"
                    eyebrow="Weekend Curation"
                    title="This weekend"
                    subtitle="Morning riverfront rides, studio workshops, and social sessions."
                    actionLabel="Browse weekend"
                    actionHref="/explore?date=weekend"
                    tone="light"
                  />
                </Reveal>

                <StaggerGrid className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {thisWeekend.map((event) => (
                    <StaggerItem key={event.id}>
                      <EventCard event={event} variant="grid" tone="light" />
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            </section>
          ) : null}

          {/* ACT 4 — Explore Sports & Music / Nightlife Cinematic Split */}
          {sportsItems.length > 0 || nightlifeItems.length > 0 ? (
            <section
              aria-labelledby="feed-dual-pillars"
              className="border-b border-[var(--border-dark)] bg-[#101317] py-14 text-[#F5F2EB] sm:py-18"
            >
              <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
                {/* Sports & Floodlit Turfs */}
                {sportsItems.length > 0 ? (
                  <div className="space-y-8">
                    <Reveal>
                      <SectionHeader
                        id="feed-dual-pillars"
                        indexLabel="03"
                        eyebrow="Play & Compete"
                        title="Explore sports & night turfs"
                        subtitle="Box cricket arenas, indoor badminton courts, and pickleball mixers."
                        actionLabel="All sports"
                        actionHref="/categories/sports"
                        tone="dark"
                      />
                    </Reveal>

                    <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
                      <Reveal className="lg:col-span-5">
                        <SpatialTiltCard maxTilt={3.5}>
                          <Link
                            href="/categories/sports"
                            className="group/card relative flex h-full min-h-[280px] flex-col justify-end overflow-hidden rounded-2xl border border-[var(--border-dark-strong)] bg-[#202A32] p-6"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/section-night-sports.jpg"
                              alt="Floodlit urban box cricket and pickleball turf court at night"
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.06]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#101317] via-[#101317]/60 to-transparent" />
                            <div className="relative z-10 space-y-2">
                              <span className="font-mono-tech inline-flex items-center rounded-full bg-[var(--accent-lime)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#101317]">
                                Floodlit Courts
                              </span>
                              <h3 className="font-display text-2xl font-bold text-[#F5F2EB]">
                                Turf &amp; Court Sessions
                              </h3>
                              <p className="text-xs leading-relaxed text-[#CBD3DA]">
                                Book or join evening box cricket, synthetic
                                badminton, and pickleball across Benz Circle &amp;
                                Patamata.
                              </p>
                              <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--accent-lime)]">
                                Open Sports Hub
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </Link>
                        </SpatialTiltCard>
                      </Reveal>

                      <StaggerGrid className="grid grid-cols-1 gap-4 lg:col-span-7">
                        {sportsItems.map((event) => (
                          <StaggerItem key={event.id}>
                            <EventCard
                              event={event}
                              variant="list"
                              tone="dark"
                            />
                          </StaggerItem>
                        ))}
                      </StaggerGrid>
                    </div>
                  </div>
                ) : null}

                {/* Music & Nightlife */}
                {nightlifeItems.length > 0 ? (
                  <div className="space-y-8 border-t border-[var(--border-dark)] pt-14">
                    <Reveal>
                      <SectionHeader
                        indexLabel="04"
                        eyebrow="Sounds & Stage"
                        title="Music & nightlife"
                        subtitle="Acoustic courtyard sets, karaoke open mics, and late-evening mixers."
                        actionLabel="Explore live sounds"
                        actionHref="/categories/music-live"
                        tone="dark"
                      />
                    </Reveal>

                    <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
                      <StaggerGrid className="order-2 grid grid-cols-1 gap-4 lg:order-1 lg:col-span-7">
                        {nightlifeItems.map((event) => (
                          <StaggerItem key={event.id}>
                            <EventCard
                              event={event}
                              variant="list"
                              tone="dark"
                            />
                          </StaggerItem>
                        ))}
                      </StaggerGrid>

                      <Reveal className="order-1 lg:order-2 lg:col-span-5">
                        <SpatialTiltCard maxTilt={3.5}>
                          <Link
                            href="/categories/music-live"
                            className="group/card relative flex h-full min-h-[280px] flex-col justify-end overflow-hidden rounded-2xl border border-[var(--border-dark-strong)] bg-[#202A32] p-6"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/section-night-music.jpg"
                              alt="Intimate evening acoustic performance in a warm courtyard"
                              loading="lazy"
                              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.06]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#101317] via-[#101317]/60 to-transparent" />
                            <div className="relative z-10 space-y-2">
                              <span className="font-mono-tech inline-flex items-center rounded-full bg-[var(--accent-coral)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#101317]">
                                After Dusk
                              </span>
                              <h3 className="font-display text-2xl font-bold text-[#F5F2EB]">
                                Live Acoustics &amp; Open Mic
                              </h3>
                              <p className="text-xs leading-relaxed text-[#CBD3DA]">
                                Unplugged riverfront sets, poetry slams, and
                                sing-along nights off MG Road and Labbipet.
                              </p>
                              <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--accent-coral)]">
                                Browse Music &amp; Live
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </span>
                            </div>
                          </Link>
                        </SpatialTiltCard>
                      </Reveal>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="bg-[var(--surface-cloud)] py-14">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-paper)] p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#101317] text-[var(--accent-lime)]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-[var(--text-primary)]">
                No published experiences in {activeCityName} yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
                {isDemoMode
                  ? "Run database seeding or switch neighbourhoods to browse sample listings."
                  : "Live experiences appear here as local organisers publish verified listings."}
              </p>
              <Link
                href="/explore"
                className="mt-6 inline-flex min-h-[42px] items-center rounded-full bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
              >
                Browse all categories
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* ACT 5 — Interactive Vijayawada Neighbourhood Atlas (Slate #202A32) */}
      {(selectedCity?.localities ?? []).length > 0 ? (
        <section
          aria-labelledby="neighbourhoods-heading"
          className="border-b border-[var(--border-dark)] bg-[var(--surface-slate)] py-14 text-[#F5F2EB] sm:py-18"
        >
          <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
            <Reveal>
              <SectionHeader
                id="neighbourhoods-heading"
                indexLabel="05"
                eyebrow="Hyperlocal Atlas"
                title={`Explore ${activeCityName} by neighbourhood`}
                subtitle="Interactive coordinate map plotted from verified city localities across Krishna Riverfront, Benz Circle, MG Road, and Patamata."
                actionLabel="Filter marketplace"
                actionHref="/explore"
                tone="dark"
              />
            </Reveal>

            <Reveal delay={0.06}>
              <VijayawadaAtlas
                cityName={activeCityName}
                localities={selectedCity?.localities ?? []}
                localityCounts={feed.localityCounts}
                activeLocalitySlug={selectedLocality?.slug ?? null}
              />
            </Reveal>
          </div>
        </section>
      ) : null}

      {/* ACT 6 — Communities, Outdoor & Free Hidden Gems (Cloud #F5F2EB) */}
      {communityOutdoorItems.length > 0 || hiddenGems.length > 0 ? (
        <section
          aria-labelledby="feed-community-gems"
          className="border-b border-[var(--border-subtle)] bg-[var(--surface-cloud)] py-14 sm:py-18"
        >
          <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
            {communityOutdoorItems.length > 0 ? (
              <div className="space-y-8">
                <Reveal>
                  <SectionHeader
                    id="feed-community-gems"
                    indexLabel="06"
                    eyebrow="Communities & Outdoors"
                    title="Meetups, rides & hands-on circles"
                    subtitle="Morning cycling groups, board-game socials, and creative courtyard workshops."
                    actionLabel="Browse communities"
                    actionHref="/categories/meetups-community"
                    tone="light"
                  />
                </Reveal>

                <StaggerGrid className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {communityOutdoorItems.map((event) => (
                    <StaggerItem key={event.id}>
                      <EventCard event={event} variant="grid" tone="light" />
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            ) : null}

            {hiddenGems.length > 0 ? (
              <div className="rounded-3xl border border-[var(--border-strong)] bg-[#ECE8DE] p-6 sm:p-9">
                <Reveal>
                  <SectionHeader
                    indexLabel="07"
                    eyebrow="Open Access"
                    title={`Hidden gems around ${activeCityName}`}
                    subtitle="Free community sessions and open local gatherings with zero entry fee."
                    actionLabel="All free experiences"
                    actionHref="/explore?price=free"
                    tone="light"
                  />
                </Reveal>

                <StaggerGrid className="mt-7 grid grid-cols-1 gap-5 lg:grid-cols-3">
                  {hiddenGems.map((event) => (
                    <StaggerItem key={event.id}>
                      <EventCard event={event} variant="grid" tone="light" />
                    </StaggerItem>
                  ))}
                </StaggerGrid>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ACT 7 — Category Discovery Matrix */}
      <section
        aria-labelledby="categories-heading"
        className="bg-[var(--surface-paper)] py-14 sm:py-18"
      >
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeader
              id="categories-heading"
              indexLabel="08"
              eyebrow="Browse by Interest"
              title="Every lane of the city"
              subtitle="Jump straight into a curated discipline across sports, live sound, culture, and workshops."
              actionLabel="Open full marketplace"
              actionHref="/explore"
              tone="light"
            />
          </Reveal>

          <StaggerGrid className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {categories.slice(0, 8).map((cat) => (
              <StaggerItem key={cat.id}>
                <Link
                  href={`/categories/${encodeURIComponent(cat.slug)}`}
                  className="group flex h-full items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-cloud)] p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--surface-midnight)] hover:bg-[var(--surface-paper)] hover:shadow-md"
                >
                  <CategoryIconTile
                    iconName={cat.iconName}
                    accentToken={cat.accentToken}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-heading text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-coral-ink)]">
                        {cat.name}
                      </p>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-40 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                    </div>
                    {cat.description ? (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                        {cat.description}
                      </p>
                    ) : null}
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-8 bg-[#101317] p-8">
          <div className="mx-auto h-96 max-w-7xl animate-pulse rounded-2xl bg-[#202A32]" />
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
      <DiscoverContent />
    </Suspense>
  );
}
