"use client";

import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Compass,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
} from "lucide-react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { SpatialTiltCard } from "@/components/motion/primitives";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import type { PublicEventCardDto } from "@/server/modules/discovery/types";

interface CinematicHeroProps {
  cityName: string;
  localityName: string | null;
  totalLiveCount: number;
  localityCount?: number;
  featuredEvent: PublicEventCardDto | null;
  heroVideoSrc?: string | null;
}

export function CinematicHero({
  cityName,
  localityName,
  totalLiveCount,
  localityCount = 11,
  featuredEvent,
  heroVideoSrc = null,
}: CinematicHeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();

  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(35);
  const smoothX = useSpring(pointerX, { stiffness: 140, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 140, damping: 24 });
  const atmosphericGlow = useMotionTemplate`radial-gradient(640px circle at ${smoothX}% ${smoothY}%, rgba(230, 74, 25, 0.14), transparent 62%)`;

  function handlePointerMove(event: React.MouseEvent<HTMLElement>) {
    if (prefersReduced || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX.set(((event.clientX - rect.left) / rect.width) * 100);
    pointerY.set(((event.clientY - rect.top) / rect.height) * 100);
  }

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const contentY = useTransform(scrollYProgress, [0, 1], ["0%", "8%"]);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.02, 1.1]);

  const featuredSchedule = featuredEvent
    ? formatEventSchedule(
        featuredEvent.startAt,
        featuredEvent.endAt,
        featuredEvent.timezone,
      )
    : null;

  return (
    <section
      ref={containerRef}
      onMouseMove={handlePointerMove}
      className="relative flex min-h-[82vh] flex-col justify-between overflow-hidden border-b border-[var(--border-dark)] bg-[#101114] text-[#F5F3EE]"
    >
      {/* Parallax Atmospheric Backdrop (Video-ready with verified high-res still fallback) */}
      <motion.div
        aria-hidden="true"
        style={prefersReduced ? undefined : { y: bgY, scale: bgScale }}
        className="pointer-events-none absolute inset-0"
      >
        {heroVideoSrc ? (
          <video
            autoPlay
            muted
            loop
            playsInline
            poster="/images/hero-vijayawada-night.jpg"
            className="h-full w-full object-cover opacity-70"
          >
            <source src={heroVideoSrc} type="video/mp4" />
          </video>
        ) : (
          <Image
            src="/images/hero-vijayawada-night.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            style={{ objectPosition: "center 45%" }}
            className="animate-ambient-drift object-cover opacity-70"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#101114] via-[#101114]/84 to-[#101114]/38" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101114] via-transparent to-[#101114]/60" />
        <div className="spatial-grid-bg absolute inset-0 opacity-45" />
        {!prefersReduced ? (
          <motion.div
            style={{ background: atmosphericGlow }}
            className="absolute inset-0"
          />
        ) : null}
      </motion.div>

      <motion.div
        style={prefersReduced ? undefined : { y: contentY }}
        className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          {/* Left 8 Columns: Monumental Typography & Command Search */}
          <div className="space-y-7 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-tech inline-flex items-center gap-2 rounded-md border border-[var(--border-dark-strong)] bg-[#1B222A]/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F5F2EB]">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-lime)]" />
                {localityName ? `${localityName} · ${cityName}` : `${cityName} · Andhra Pradesh`}
              </span>
              <span className="font-mono-tech hidden items-center gap-1.5 rounded-md border border-[var(--border-dark)] bg-[#101114]/80 px-2.5 py-1 text-[11px] text-[var(--text-on-dark-muted)] sm:inline-flex">
                <Compass className="h-3 w-3 text-[var(--accent-coral)]" aria-hidden="true" />
                Krishna Riverfront · Pilot Launch
              </span>
              {totalLiveCount > 0 ? (
                <span className="font-mono-tech inline-flex items-center rounded-md bg-[var(--accent-lime-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-lime)]">
                  {totalLiveCount} live {totalLiveCount === 1 ? "listing" : "listings"}
                </span>
              ) : (
                <span className="font-mono-tech inline-flex items-center rounded-md border border-[var(--accent-coral)]/35 bg-[var(--accent-coral)]/12 px-2.5 py-1 text-[11px] font-semibold text-[#FF9B7D]">
                  {localityCount} active neighbourhoods
                </span>
              )}
            </div>

            <div className="space-y-4">
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent-lime)]">
                Discover. Connect. Experience.
              </p>
              <h1 className="font-display text-4xl font-extrabold leading-[1.03] tracking-tight text-[#F5F3EE] sm:text-5xl lg:text-[4rem]">
                {localityName ? (
                  <>
                    {localityName}, there&apos;s{" "}
                    <span className="text-[var(--accent-coral)]">more</span>{" "}
                    to experience.
                  </>
                ) : (
                  <>
                    {cityName}, there&apos;s{" "}
                    <span className="text-[var(--accent-coral)]">more</span>{" "}
                    to experience.
                  </>
                )}
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[#CBD3DA] sm:text-lg">
                Live music and nightlife, floodlit sports turfs, karaoke nights,
                local hobby circles, and weekend gatherings across {cityName}.
              </p>
            </div>

            {/* Architectural Search & Date Command Bar */}
            <form
              action="/explore"
              method="GET"
              className="grid gap-2 rounded-xl border border-[var(--border-dark-strong)] bg-[#101317]/90 p-2 shadow-2xl shadow-black/45 backdrop-blur-md sm:grid-cols-12 sm:items-center"
            >
              <label htmlFor="hero-search-query" className="relative sm:col-span-6">
                <span className="sr-only">Search experiences, venues, or sports</span>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent-coral)]"
                  aria-hidden="true"
                />
                <input
                  id="hero-search-query"
                  type="search"
                  name="q"
                  placeholder="Box cricket, acoustic live, filter coffee…"
                  className="min-h-[46px] w-full rounded-lg bg-transparent pr-3 pl-10 text-sm text-[#F5F2EB] placeholder:text-[#8E9AA5] focus:outline-none"
                />
              </label>

              <label
                htmlFor="hero-date-select"
                className="relative border-t border-[var(--border-dark)] pt-1.5 sm:col-span-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2"
              >
                <span className="sr-only">Select date window</span>
                <CalendarDays
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--accent-lime)]"
                  aria-hidden="true"
                />
                <select
                  id="hero-date-select"
                  name="date"
                  defaultValue=""
                  className="min-h-[46px] w-full cursor-pointer rounded-lg bg-transparent pr-2 pl-9 text-xs font-semibold text-[#F5F2EB] focus:outline-none [&>option]:bg-[#101317] [&>option]:text-[#F5F2EB]"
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
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-coral)] px-5 text-xs font-bold uppercase tracking-[0.08em] text-[#101317] transition-all hover:bg-[var(--accent-coral-hover)] active:scale-[0.98]"
                >
                  <span>Explore</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>

            {/* Primary & Secondary Hero Actions + Quick-Filter Links */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/explore"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--accent-coral)] px-5 text-xs font-bold uppercase tracking-[0.08em] text-[#101114] transition-all hover:bg-[var(--accent-coral-hover)] active:scale-[0.98]"
              >
                <span>Explore Experiences</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/organiser/onboarding"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--border-dark-strong)] bg-[#1B222A]/85 px-5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F5F3EE] transition-colors hover:border-[var(--accent-lime)] hover:text-[var(--accent-lime)]"
              >
                <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Host an Experience</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#CBD3DA]">
              <Link
                href="/explore?date=today"
                className="inline-flex min-h-[36px] items-center gap-1.5 border-b border-transparent py-1 transition-colors hover:border-[var(--accent-lime)] hover:text-[var(--accent-lime)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lime)]" />
                Happening today
              </Link>
              <Link
                href="/explore?date=weekend"
                className="inline-flex min-h-[36px] items-center gap-1.5 border-b border-transparent py-1 transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-coral)]" />
                This weekend
              </Link>
              <Link
                href="/categories/sports"
                className="inline-flex min-h-[36px] items-center border-b border-transparent py-1 transition-colors hover:border-[#F5F2EB]/50 hover:text-[#F5F2EB]"
              >
                Sports &amp; turfs
              </Link>
              <Link
                href="/venues"
                className="inline-flex min-h-[36px] items-center border-b border-transparent py-1 transition-colors hover:border-[#F5F2EB]/50 hover:text-[#F5F2EB]"
              >
                Book venue slots
              </Link>
            </div>
          </div>

          {/* Right 4 Columns: 3D Floating Live Dispatch OR Honest Launch Cohort Card */}
          <div className="lg:col-span-4">
            {featuredEvent && featuredSchedule ? (
              <SpatialTiltCard maxTilt={4} glowColor="rgba(201, 243, 106, 0.16)">
                <Link
                  href={`/events/${featuredEvent.slug}`}
                  className="group/card block overflow-hidden rounded-xl border border-[var(--border-dark-strong)] bg-[#1B222A]/90 p-3 shadow-2xl shadow-black/45 backdrop-blur-md transition-colors hover:border-[var(--accent-lime)]/60"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-[#101317]">
                    {featuredEvent.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={featuredEvent.posterUrl}
                        alt={featuredEvent.title}
                        className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.06]"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101317]/80 via-transparent to-transparent" />
                    <span className="font-mono-tech absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-[#101317]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)] backdrop-blur-sm">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Featured Dispatch
                    </span>
                    <span className="font-mono-tech absolute right-2.5 bottom-2.5 rounded-md bg-[var(--accent-coral)] px-2.5 py-0.5 text-[11px] font-bold text-[#101317]">
                      {formatInrPrice(
                        featuredEvent.priceMode,
                        featuredEvent.priceAmountInr,
                      )}
                    </span>
                  </div>

                  <div className="space-y-2 px-1 pt-3 pb-1">
                    <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
                      {featuredEvent.subcategory?.name ?? featuredEvent.category.name}
                    </p>
                    <h2 className="line-clamp-2 font-heading text-base font-bold text-[#F5F2EB] transition-colors group-hover/card:text-[var(--accent-lime)]">
                      {featuredEvent.title}
                    </h2>
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-[#9BA7B2]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-[var(--accent-coral)]" />
                        <span className="truncate">
                          {featuredEvent.localityName ?? featuredEvent.venueName}
                        </span>
                      </span>
                      <span className="font-mono-tech inline-flex shrink-0 items-center gap-1 font-semibold text-[#F5F2EB]">
                        {featuredSchedule.dateLabel}
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                      </span>
                    </div>
                  </div>
                </Link>
              </SpatialTiltCard>
            ) : (
              <SpatialTiltCard maxTilt={3.5} glowColor="rgba(255, 112, 74, 0.14)">
                <div className="rounded-xl border border-[var(--border-dark-strong)] bg-[#14191F]/92 p-5 shadow-2xl shadow-black/45 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-lime)]">
                      {cityName} Launch Cohort
                    </span>
                    <span className="font-mono-tech rounded-sm bg-[var(--accent-coral)]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FF9B7D]">
                      Onboarding Hosts
                    </span>
                  </div>
                  <p className="mt-2.5 font-display text-xl font-bold text-[#F5F2EB]">
                    Built for real local gatherings
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD3DA]">
                    First listings are onboarding directly with verified{" "}
                    {cityName} organisers, sports turfs, and community clubs — no
                    placeholder events or inflated metrics.
                  </p>
                  <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border-dark)] pt-4 sm:flex-row lg:flex-col">
                    <Link
                      href="/organiser/onboarding"
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[var(--accent-lime)] px-4 text-xs font-bold text-[#101317] transition-colors hover:bg-[var(--accent-lime-hover)]"
                    >
                      <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Host an experience</span>
                    </Link>
                    <Link
                      href="/cities/vijayawada"
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-dark-strong)] bg-[#202A32]/70 px-4 text-xs font-semibold text-[#F5F2EB] transition-colors hover:border-[var(--accent-coral)]"
                    >
                      <span>Explore {localityCount} hubs</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </SpatialTiltCard>
            )}
          </div>
        </div>
      </motion.div>

      {/* Subtle Scroll Indicator */}
      <div className="relative mx-auto flex w-full max-w-7xl items-center justify-between px-4 pb-5 text-[11px] text-[#8E9AA5] sm:px-6 lg:px-8">
        <span className="font-mono-tech uppercase tracking-[0.14em]">
          Scroll to explore {cityName}
        </span>
        <motion.span
          aria-hidden="true"
          animate={prefersReduced ? undefined : { y: [0, 4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="inline-flex items-center gap-1 text-[var(--accent-coral)]"
        >
          <ChevronDown className="h-4 w-4" />
        </motion.span>
      </div>
    </section>
  );
}
