import { ArrowRight, ArrowUpRight, QrCode, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { CinematicHero } from "@/components/home/cinematic-hero";
import { CinematicIntro } from "@/components/home/cinematic-intro";
import { VijayawadaLocalityBrowser } from "@/components/home/vijayawada-locality-browser";
import { Reveal } from "@/components/motion/primitives";
import { EditorialVisual } from "@/components/ui/editorial-visual";
import { brandConfig } from "@/config/brand";
import { EDITORIAL_VISUALS } from "@/config/editorial-media";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { getHomeFeedSections } from "@/server/modules/discovery/service";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { getActiveCategoryTree } from "@/server/modules/taxonomy/service";

const CULTURE_QUARTET = [
  {
    slug: "sports",
    label: "Sports & Turfs",
    aspect: "aspect-[4/5]",
    colSpan: "lg:col-span-4",
  },
  {
    slug: "music-live",
    label: "Music & Nightlife",
    aspect: "aspect-[16/10]",
    colSpan: "lg:col-span-5",
  },
  {
    slug: "karaoke-open-mic",
    label: "Karaoke & Open Mic",
    aspect: "aspect-[4/5]",
    colSpan: "lg:col-span-3",
  },
  {
    slug: "meetups-community",
    label: "Communities & Meetups",
    aspect: "aspect-[16/9]",
    colSpan: "lg:col-span-6",
  },
  {
    slug: "drives-outdoor",
    label: "Drives & Outdoor",
    aspect: "aspect-[16/9]",
    colSpan: "lg:col-span-6",
  },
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

  const feed = await getHomeFeedSections(db, {
    citySlug: activeCitySlug,
    localitySlug: selectedLocality?.slug ?? null,
    savedEventIds: savedIds,
  });

  const featuredList = (
    feed.happeningToday.length > 0
      ? feed.happeningToday
      : feed.thisWeekend.length > 0
        ? feed.thisWeekend
        : feed.popular
  ).slice(0, 6);

  const todaySpotlight = featuredList[0] ?? null;

  return (
    <div className="w-full bg-[#F4F1EA] text-[#171717]">
      {/* 1. Optional First-Visit Film Reveal + Asymmetric Hero */}
      <CinematicIntro cityName={activeCityName} />

      <CinematicHero
        cityName={activeCityName}
        localityName={selectedLocality?.name ?? null}
        featuredEvent={todaySpotlight}
      />

      {/* 2. Experiences Worth Stepping Out For (Editorial Asymmetric Spread) */}
      <section
        aria-labelledby="stepping-out-heading"
        className="border-b border-[#D8D2C8] bg-[#F4F1EA] py-14 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-5">
              <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.16em] text-[#77736D]">
                Independent City Culture
              </p>
              <h2
                id="stepping-out-heading"
                className="font-display text-3xl leading-[1.06] text-[#171717] sm:text-4xl"
              >
                Experiences worth stepping out for.
              </h2>
              <p className="text-sm leading-relaxed text-[#4B4843] sm:text-base">
                DESTIVA brings together {activeCityName}&apos;s live music
                evenings, floodlit sports turfs, karaoke rooms, cultural
                gatherings, and weekend drives in one curated publication.
              </p>
              <div className="pt-2">
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-1.5 border-b border-[#171717] pb-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#171717] transition-colors hover:border-[#C65336] hover:text-[#C65336]"
                >
                  <span>Browse the catalogue</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-[#D8D2C8] bg-[#EAE5DA]">
                <Image
                  src="/images/section-night-music.jpg"
                  alt="Acoustic evening music gathering"
                  fill
                  sizes="(max-width: 640px) 100vw, 30vw"
                  className="object-cover"
                />
              </div>
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-[#D8D2C8] bg-[#EAE5DA] sm:translate-y-6">
                <Image
                  src="/images/editorial-food.jpg"
                  alt="Filter coffee and local tasting table"
                  fill
                  sizes="(max-width: 640px) 100vw, 30vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Discover by Interest (Editorial Index) */}
      <section
        aria-labelledby="discover-interest-heading"
        className="border-b border-[#D8D2C8] bg-[#FAF8F4] py-12 sm:py-16"
      >
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.16em] text-[#77736D]">
                Disciplines
              </p>
              <h2
                id="discover-interest-heading"
                className="mt-1 font-display text-3xl text-[#171717]"
              >
                Discover by interest
              </h2>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#171717] hover:text-[#C65336]"
            >
              <span>All categories</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-[#D8D2C8] border-y border-[#D8D2C8]">
            {categories.map((cat, idx) => (
              <Link
                key={cat.id}
                href={`/categories/${encodeURIComponent(cat.slug)}`}
                className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#F4F1EA]/70 sm:px-2"
              >
                <div className="flex items-baseline gap-4">
                  <span className="font-mono-tech text-xs text-[#77736D]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="font-display text-2xl text-[#171717] transition-colors group-hover:text-[#C65336] sm:text-[1.75rem]">
                    {cat.name}
                  </span>
                </div>
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#77736D] group-hover:text-[#171717]">
                  <span className="hidden sm:inline">Explore</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Featured Real Events & Experiences (Honest Empty State when 0 Published) */}
      <section
        aria-labelledby="featured-events-heading"
        className="border-b border-[#D8D2C8] bg-[#F4F1EA] py-14 sm:py-20"
      >
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.16em] text-[#77736D]">
                Verified Listings
              </p>
              <h2
                id="featured-events-heading"
                className="mt-1 font-display text-3xl text-[#171717] sm:text-4xl"
              >
                Featured in {activeCityName}
              </h2>
            </div>
            {featuredList.length > 0 ? (
              <Link
                href="/explore"
                className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#171717] hover:text-[#C65336]"
              >
                <span>View full calendar</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          {featuredList.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredList.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <Reveal>
              <div className="grid gap-6 rounded-xl border border-[#D8D2C8] bg-[#FAF8F4] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
                <div className="space-y-3 lg:col-span-7">
                  <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C65336]">
                    Founding City Edition
                  </p>
                  <h3 className="font-display text-2xl text-[#171717] sm:text-3xl">
                    First {activeCityName} experiences are being curated.
                  </h3>
                  <p className="max-w-xl text-sm leading-relaxed text-[#4B4843]">
                    Every listing published on DESTIVA goes through host
                    verification before tickets open. While our founding cohort
                    of turfs, musicians, and community clubs completes
                    onboarding, you can browse categories, search neighbourhoods,
                    or submit your own gathering.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
                  <Link
                    href="/explore"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#D8D2C8] bg-[#F4F1EA] px-5 text-xs font-semibold uppercase tracking-[0.08em] text-[#171717] transition-colors hover:border-[#171717]"
                  >
                    Browse categories
                  </Link>
                  <Link
                    href="/organiser/onboarding"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#171717] px-5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F4F1EA] transition-colors hover:bg-[#C65336]"
                  >
                    <span>Join as an organiser</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* 5. Sports, Music, Nightlife & Communities (Dark Editorial Contrast Band) */}
      <section
        aria-labelledby="culture-quartet-heading"
        className="border-b border-[#2B2A27] bg-[#171717] py-14 text-[#F4F1EA] sm:py-20"
      >
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.16em] text-[#A9A49B]">
              City Rhythms
            </p>
            <h2
              id="culture-quartet-heading"
              className="font-display text-3xl leading-[1.06] text-[#F4F1EA] sm:text-4xl"
            >
              Sports, music, nightlife and communities
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-12">
            {CULTURE_QUARTET.map((item) => {
              const asset = EDITORIAL_VISUALS[item.slug];
              if (!asset) return null;
              return (
                <Link
                  key={item.slug}
                  href={`/categories/${encodeURIComponent(item.slug)}`}
                  className={`group relative flex flex-col justify-end overflow-hidden rounded-xl border border-white/15 bg-[#22211F] ${item.colSpan} ${item.aspect}`}
                >
                  <EditorialVisual
                    asset={asset}
                    scrim="card"
                    sizes="(max-width: 1024px) 100vw, 45vw"
                    className="absolute inset-0"
                    imgClassName="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                  />
                  <div className="relative z-10 flex items-end justify-between gap-3 p-5">
                    <div className="space-y-1">
                      <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#A9A49B]">
                        {item.label}
                      </p>
                      <h3 className="font-display text-xl text-[#F4F1EA] transition-colors group-hover:text-[#C65336] sm:text-2xl">
                        {asset.title}
                      </h3>
                    </div>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 text-[#F4F1EA]"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Explore Vijayawada Neighbourhoods (Searchable Locality Browser) */}
      <VijayawadaLocalityBrowser
        cityName={activeCityName}
        localities={selectedCity?.localities ?? []}
        localityCounts={feed.localityCounts}
        activeLocalitySlug={selectedLocality?.slug ?? null}
      />

      {/* 7. Host an Experience with DESTIVA */}
      <section
        aria-labelledby="host-cta-heading"
        className="bg-[#FAF8F4] py-14 text-[#171717] sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 rounded-xl border border-[#D8D2C8] bg-[#F4F1EA] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-8">
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C65336]">
                For Organisers, Venues &amp; Clubs
              </p>
              <h2
                id="host-cta-heading"
                className="font-display text-3xl leading-[1.08] text-[#171717] sm:text-4xl"
              >
                Host an experience with DESTIVA
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-[#4B4843]">
                Run a box-cricket arena, acoustic listening room, pottery table,
                or weekend cycling club in {activeCityName}? Publish verified
                listings, accept Razorpay test/checkout bookings, and validate
                attendee entry with single-use QR tickets.
              </p>
              <div className="flex flex-wrap gap-5 pt-2 text-xs text-[#4B4843]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#C65336]" aria-hidden="true" />
                  Server-verified host permissions
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="h-4 w-4 text-[#C65336]" aria-hidden="true" />
                  Unique cryptographic QR check-in
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                href="/organiser/onboarding"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-xs font-semibold uppercase tracking-[0.1em] text-[#F4F1EA] transition-colors hover:bg-[#C65336]"
              >
                <span>Start host onboarding</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="h-[440px] animate-pulse rounded-xl bg-[#EAE5DA]" />
      <div className="h-48 animate-pulse rounded-xl bg-[#EAE5DA]" />
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <DiscoverContent />
    </Suspense>
  );
}
