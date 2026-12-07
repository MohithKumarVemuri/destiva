"use client";

import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Compass,
  MapPin,
  Search,
  Sparkles,
} from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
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
  featuredEvent: PublicEventCardDto | null;
  heroVideoSrc?: string | null;
}

export function CinematicHero({
  cityName,
  localityName,
  totalLiveCount,
  featuredEvent,
  heroVideoSrc = null,
}: CinematicHeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();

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
      className="relative overflow-hidden border-b border-[var(--border-dark)] bg-[#101317] text-[#F5F2EB]"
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
            className="h-full w-full object-cover opacity-65"
          >
            <source src={heroVideoSrc} type="video/mp4" />
          </video>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/images/hero-vijayawada-night.jpg"
            alt=""
            className="animate-ambient-drift h-full w-full object-cover opacity-65"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#101317] via-[#101317]/82 to-[#101317]/40" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101317] via-transparent to-[#101317]/55" />
        <div className="spatial-grid-bg absolute inset-0 opacity-60" />
      </motion.div>

      <motion.div
        style={prefersReduced ? undefined : { y: contentY }}
        className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          {/* Left 8 Columns: Monumental Typography & Command Search */}
          <div className="space-y-7 lg:col-span-8">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-3"
            >
              <span className="font-mono-tech inline-flex items-center gap-2 rounded-full border border-[var(--border-dark-strong)] bg-[#202A32]/85 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F5F2EB] backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent-lime)]" />
                {localityName ? `${localityName} · ${cityName}` : `${cityName} · Andhra Pradesh`}
              </span>
              <span className="font-mono-tech hidden items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[#101317]/75 px-3 py-1 text-[11px] text-[var(--text-on-dark-muted)] sm:inline-flex">
                <Compass className="h-3 w-3 text-[var(--accent-coral)]" aria-hidden="true" />
                16.5062° N · 80.6480° E
              </span>
              {totalLiveCount > 0 ? (
                <span className="font-mono-tech inline-flex items-center rounded-full bg-[var(--accent-lime-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-lime)]">
                  {totalLiveCount} live listings
                </span>
              ) : null}
            </motion.div>

            <div className="space-y-4">
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="font-display text-4xl font-extrabold leading-[1.03] tracking-tight text-[#F5F2EB] sm:text-5xl lg:text-[4rem]"
              >
                {localityName ? (
                  <>
                    Your city has a{" "}
                    <span className="text-[var(--accent-coral)]">different</span>{" "}
                    side in {localityName}.
                  </>
                ) : (
                  <>
                    Your city has a{" "}
                    <span className="text-[var(--accent-coral)]">different</span>{" "}
                    side.
                  </>
                )}
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-2xl text-base leading-relaxed text-[#CBD3DA] sm:text-lg"
              >
                Find the games, gatherings, sounds and experiences happening around you.
              </motion.p>
            </div>

            {/* Sophisticated Glassmorphic Search & Date Command Bar */}
            <motion.form
              action="/explore"
              method="GET"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid gap-2 rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317]/85 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl sm:grid-cols-12 sm:items-center"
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
                  className="min-h-[46px] w-full rounded-xl bg-transparent pr-3 pl-10 text-sm text-[#F5F2EB] placeholder:text-[#8E9AA5] focus:outline-none"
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
                  className="min-h-[46px] w-full cursor-pointer rounded-xl bg-transparent pr-2 pl-9 text-xs font-semibold text-[#F5F2EB] focus:outline-none [&>option]:bg-[#101317] [&>option]:text-[#F5F2EB]"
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
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-coral)] px-5 text-xs font-bold uppercase tracking-[0.08em] text-[#101317] transition-all hover:bg-[var(--accent-coral-hover)] active:scale-[0.98]"
                >
                  <span>Explore</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.form>

            {/* Quick Exploration Action Chips */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.28 }}
              className="flex flex-wrap items-center gap-2.5 text-xs font-semibold"
            >
              <Link
                href="/explore?date=today"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[#202A32]/75 px-3.5 py-1.5 text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)] hover:text-[var(--accent-lime)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-lime)]" />
                Happening now
              </Link>
              <Link
                href="/explore?date=weekend"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[#202A32]/75 px-3.5 py-1.5 text-[#F5F2EB] transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-coral)]" />
                This weekend
              </Link>
              <Link
                href="/categories/sports"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[#202A32]/75 px-3.5 py-1.5 text-[#F5F2EB] transition-colors hover:border-[var(--accent-lime)]"
              >
                Night turf &amp; sports
              </Link>
              <Link
                href="/explore?price=free"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[#202A32]/75 px-3.5 py-1.5 text-[#F5F2EB] transition-colors hover:border-white/40"
              >
                Free hidden gems
              </Link>
            </motion.div>
          </div>

          {/* Right 4 Columns: 3D Floating Spotlight Dispatch Card */}
          <div className="lg:col-span-4">
            {featuredEvent && featuredSchedule ? (
              <SpatialTiltCard maxTilt={5} glowColor="rgba(201, 243, 106, 0.16)">
                <Link
                  href={`/events/${featuredEvent.slug}`}
                  className="group/card block overflow-hidden rounded-2xl border border-[var(--border-dark-strong)] bg-[#202A32]/85 p-3 shadow-2xl shadow-black/45 backdrop-blur-xl transition-colors hover:border-[var(--accent-lime)]/60"
                >
                  <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#101317]">
                    {featuredEvent.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={featuredEvent.posterUrl}
                        alt={featuredEvent.title}
                        className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.06]"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101317]/80 via-transparent to-transparent" />
                    <span className="font-mono-tech absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#101317]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)] backdrop-blur-sm">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Featured Dispatch
                    </span>
                    <span className="font-mono-tech absolute right-2.5 bottom-2.5 rounded-full bg-[var(--accent-coral)] px-2.5 py-0.5 text-[11px] font-bold text-[#101317]">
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
              <div className="rounded-2xl border border-[var(--border-dark)] bg-[#202A32]/80 p-5 backdrop-blur-xl">
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.1em] text-[var(--accent-lime)]">
                  Prakasam Barrage &amp; Riverfront
                </p>
                <p className="mt-2 font-display text-lg font-bold text-[#F5F2EB]">
                  {cityName} After Dark
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#9BA7B2]">
                  Discover verified evening turfs, riverside cycling groups, and
                  acoustic spaces across the city.
                </p>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
