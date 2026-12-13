import { and, count, eq } from "drizzle-orm";
import { ArrowUpRight, MapPin, PlusCircle, QrCode, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { CinematicHero } from "@/components/home/cinematic-hero";
import { CinematicIntro } from "@/components/home/cinematic-intro";
import { DiscoveryLanesBrowser } from "@/components/home/discovery-lanes-browser";
import { VijayawadaAtlas } from "@/components/home/vijayawada-atlas";
import {
  Reveal,
  SpatialTiltCard,
  StaggerGrid,
  StaggerItem,
} from "@/components/motion/primitives";
import { CategoryIconTile } from "@/components/ui/category-badge";
import { EditorialVisual } from "@/components/ui/editorial-visual";
import { SectionHeader } from "@/components/ui/section-header";
import { brandConfig } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { EDITORIAL_VISUALS } from "@/config/editorial-media";
import { getDb } from "@/db";
import { venues } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { getHomeFeedSections } from "@/server/modules/discovery/service";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { getActiveCategoryTree } from "@/server/modules/taxonomy/service";

const EDITORIAL_DISCIPLINE_LANES = [
  { slug: "sports", span: "lg:col-span-6 lg:row-span-2 min-h-[300px] lg:min-h-[416px]" },
  { slug: "music-live", span: "lg:col-span-3 min-h-[200px]" },
  { slug: "karaoke-open-mic", span: "lg:col-span-3 min-h-[200px]" },
  { slug: "meetups-community", span: "lg:col-span-3 min-h-[200px]" },
  { slug: "drives-outdoor", span: "lg:col-span-3 min-h-[200px]" },
  { slug: "food-pop-ups", span: "lg:col-span-6 min-h-[220px]" },
  { slug: "culture-festivals", span: "lg:col-span-6 min-h-[220px]" },
] as const;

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
  const env = getServerEnv();
  const isDemoMode = env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production";

  const [feed, verifiedVenueRows] = await Promise.all([
    getHomeFeedSections(db, {
      citySlug: activeCitySlug,
      localitySlug: selectedLocality?.slug ?? null,
      savedEventIds: savedIds,
    }),
    selectedCity?.id
      ? db
          .select({ value: count() })
          .from(venues)
          .where(
            and(
              eq(venues.cityId, selectedCity.id),
              eq(venues.verificationStatus, "verified"),
              ...(isDemoMode ? [] : [eq(venues.isDemoContent, false)]),
            ),
          )
      : Promise.resolve([{ value: 0 }]),
  ]);

  const verifiedVenueCount = verifiedVenueRows[0]?.value ?? 0;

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
      <CinematicIntro cityName={activeCityName} />

      <CinematicHero
        cityName={activeCityName}
        localityName={selectedLocality?.name ?? null}
        totalLiveCount={totalLiveCount}
        localityCount={(selectedCity?.localities ?? []).length || 11}
        featuredEvent={todaySpotlight}
      />

      <DiscoveryLanesBrowser
        cityName={activeCityName}
        totalLiveCount={totalLiveCount}
        weekendCount={feed.thisWeekend.length}
        categoryCounts={{
          "music-live": feed.musicAndNightlife.length,
          sports: feed.sportsAndTurfs.length,
          "karaoke-open-mic": 0,
          "meetups-community": feed.communityAndOutdoor.length,
        }}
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
        <>
          {/* ACT 2 (Launch State) — Intentional Editorial Empty State & Curation Standards */}
          <section
            aria-labelledby="launch-cohort-heading"
            className="editorial-grid-bg border-b border-[var(--border-subtle)] bg-[var(--surface-cloud)] py-12 sm:py-16"
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="grid gap-8 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-paper)] p-6 shadow-sm sm:p-8 lg:grid-cols-12 lg:items-center lg:p-10">
                <div className="space-y-4 lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-tech rounded-sm bg-[var(--surface-midnight)] px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[var(--text-on-dark)]">
                      01
                    </span>
                    <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-coral-ink)]">
                      Launch Status · {activeCityName}
                    </p>
                  </div>

                  <h2
                    id="launch-cohort-heading"
                    className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl"
                  >
                    Onboarding our first verified local experiences
                  </h2>

                  <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
                    {isDemoMode
                      ? "Run database seeding or publish an organiser event to preview listings."
                      : `DESTIVA publishes only real events and venue schedules verified by our team in ${activeCityName}. Local organisers, turf operators, and community hosts are setting up their founding listings now — explore city lanes and neighbourhoods below or apply to host the first wave.`}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      href="/organiser/onboarding"
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#101317] px-5 py-2 text-xs font-bold text-[#F5F2EB] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                    >
                      <PlusCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Host an experience</span>
                    </Link>
                    <Link
                      href="/cities/vijayawada"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-cloud)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[#101317]"
                    >
                      <span>Explore {activeCityName} hubs</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/explore"
                      className="inline-flex min-h-[42px] items-center px-2 text-xs font-semibold text-[var(--accent-coral-ink)] underline-offset-4 hover:underline"
                    >
                      Browse marketplace filters
                    </Link>
                  </div>
                </div>

                {/* Right 5 Columns: Architectural Verification Standards Panel */}
                <div className="lg:col-span-5">
                  <SpatialTiltCard maxTilt={3} glowColor="rgba(29, 110, 92, 0.14)">
                    <div className="rounded-xl border border-[var(--border-dark-strong)] bg-[#101317] p-5 text-[#F5F2EB]">
                      <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-lime)]">
                        Why zero placeholders
                      </p>
                      <ul className="mt-4 space-y-3 text-xs text-[#CBD3DA]">
                        <li className="flex items-start gap-2.5">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-lime)]" aria-hidden="true" />
                          <span>Every organiser profile and venue address is reviewed before publishing.</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-coral)]" aria-hidden="true" />
                          <span>Exact Vijayawada neighbourhood pins across {(selectedCity?.localities ?? []).length} mapped hubs.</span>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-gold)]" aria-hidden="true" />
                          <span>Signed QR digital passes and transparent INR pricing on every booking.</span>
                        </li>
                      </ul>
                    </div>
                  </SpatialTiltCard>
                </div>
              </div>
            </div>
          </section>

          {/* ACT 3 (Launch State) — Editorial City Lanes Showcase (Asymmetric Visual Grid) */}
          <section
            aria-labelledby="editorial-lanes-heading"
            className="border-b border-[var(--border-dark)] bg-[#101317] py-14 text-[#F5F2EB] sm:py-16"
          >
            <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
              <SectionHeader
                id="editorial-lanes-heading"
                indexLabel="02"
                eyebrow="Editorial City Lanes"
                title={`What ${activeCityName} gathers for`}
                subtitle="Concept photography across the seven disciplines opening first — tap any lane to check live availability or host your own session."
                actionLabel="Open marketplace"
                actionHref="/explore"
                tone="dark"
              />

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
                {EDITORIAL_DISCIPLINE_LANES.map((lane) => {
                  const asset = EDITORIAL_VISUALS[lane.slug];
                  if (!asset) return null;
                  const isHeroTile = lane.slug === "sports";

                  return (
                    <div key={lane.slug} className={lane.span}>
                      <SpatialTiltCard maxTilt={2.5} className="h-full">
                        <Link
                          href={`/categories/${encodeURIComponent(lane.slug)}`}
                          className="group/card relative flex h-full min-h-[210px] flex-col justify-end overflow-hidden rounded-xl border border-[var(--border-dark-strong)] bg-[#1B222A] p-5 transition-colors hover:border-[var(--accent-lime)]/60"
                        >
                          <EditorialVisual
                            asset={asset}
                            scrim="card"
                            sizes={
                              isHeroTile
                                ? "(max-width: 1024px) 100vw, 50vw"
                                : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                            }
                            className="absolute inset-0"
                            imgClassName="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.05]"
                          />
                          <div className="relative z-10 flex items-end justify-between gap-3">
                            <div className="space-y-1">
                              <span className="font-mono-tech inline-flex items-center rounded-sm bg-[#101317]/85 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
                                {asset.eyebrow} · Onboarding
                              </span>
                              <h3
                                className={`font-display font-bold text-[#F5F2EB] transition-colors group-hover/card:text-[var(--accent-lime)] ${
                                  isHeroTile ? "text-2xl sm:text-3xl" : "text-lg"
                                }`}
                              >
                                {asset.title}
                              </h3>
                              <p className="line-clamp-2 max-w-md text-xs text-[#CBD3DA]">
                                {asset.caption}
                              </p>
                            </div>
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-[#101317]/80 text-[#F5F2EB] transition-colors group-hover/card:border-[var(--accent-coral)] group-hover/card:bg-[var(--accent-coral)] group-hover/card:text-[#101317]">
                              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </span>
                          </div>
                        </Link>
                      </SpatialTiltCard>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Interactive 2.5D Vijayawada Neighbourhood Atlas (Slate #202A32) */}
      {(selectedCity?.localities ?? []).length > 0 ? (
        <section
          aria-labelledby="neighbourhoods-heading"
          className="border-b border-[var(--border-dark)] bg-[var(--surface-slate)] py-14 text-[#F5F2EB] sm:py-16"
        >
          <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
            <Reveal>
              <SectionHeader
                id="neighbourhoods-heading"
                indexLabel={hasAnyListings ? "05" : "03"}
                eyebrow="Hyperlocal Atlas"
                title={`Explore ${activeCityName} by neighbourhood`}
                subtitle="Coordinate map plotted from configured city localities across Krishna Riverfront, Benz Circle, MG Road, and Patamata."
                actionLabel="Filter marketplace"
                actionHref="/explore"
                tone="dark"
              />
            </Reveal>

            <Reveal delay={0.04}>
              <VijayawadaAtlas
                cityName={activeCityName}
                localities={selectedCity?.localities ?? []}
                localityCounts={feed.localityCounts}
                activeLocalitySlug={selectedLocality?.slug ?? null}
                verifiedVenueCount={verifiedVenueCount}
              />
            </Reveal>
          </div>
        </section>
      ) : null}

      {/* Communities, Outdoor & Free Hidden Gems (Cloud #F5F2EB) */}
      {communityOutdoorItems.length > 0 || hiddenGems.length > 0 ? (
        <section
          aria-labelledby="feed-community-gems"
          className="border-b border-[var(--border-subtle)] bg-[var(--surface-cloud)] py-14 sm:py-16"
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
              <div className="rounded-2xl border border-[var(--border-strong)] bg-[#ECE8DE] p-6 sm:p-9">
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

      {/* Category Discovery Index */}
      <section
        aria-labelledby="categories-heading"
        className="bg-[var(--surface-paper)] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <Reveal>
            <SectionHeader
              id="categories-heading"
              indexLabel={hasAnyListings ? "08" : "04"}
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
                  className="group flex h-full items-start gap-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-cloud)] p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--surface-midnight)] hover:bg-[var(--surface-paper)] hover:shadow-md"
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
