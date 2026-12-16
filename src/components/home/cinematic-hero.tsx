"use client";

import {
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import type { PublicEventCardDto } from "@/server/modules/discovery/types";

interface CinematicHeroProps {
  cityName: string;
  localityName: string | null;
  featuredEvent: PublicEventCardDto | null;
  heroVideoSrc?: string | null;
}

export function CinematicHero({
  cityName,
  localityName,
  featuredEvent,
  heroVideoSrc = "/videos/destiva-intro.mp4",
}: CinematicHeroProps) {
  const prefersReduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);

  const featuredSchedule = featuredEvent
    ? formatEventSchedule(
        featuredEvent.startAt,
        featuredEvent.endAt,
        featuredEvent.timezone,
      )
    : null;

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) {
      videoRef.current.muted = next;
    }
  }

  function replayHeroVideo() {
    if (!videoRef.current) return;
    videoRef.current.currentTime = 0;
    void videoRef.current.play().catch(() => {});
  }

  return (
    <section className="border-b border-[#D8D2C8] bg-[#F4F1EA] text-[#171717]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left 5 Columns: Asymmetric Editorial Typography & Search */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6 lg:col-span-5"
          >
            <p className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.18em] text-[#77736D]">
              {localityName
                ? `${localityName} · ${cityName}, Andhra Pradesh`
                : `${cityName}, Andhra Pradesh`}
            </p>

            <div className="space-y-4">
              <h1 className="font-display text-5xl leading-[0.98] tracking-[-0.02em] text-[#171717] sm:text-6xl lg:text-[4.25rem]">
                {cityName}, <span className="italic text-[#C65336]">beyond</span>{" "}
                the usual.
              </h1>

              <p className="max-w-md text-base leading-relaxed text-[#4B4843] sm:text-[17px]">
                Find the places, people and experiences that make your city come
                alive.
              </p>
            </div>

            {/* Minimal Editorial Search */}
            <form
              action="/explore"
              method="GET"
              className="flex items-center gap-2 border-b border-[#171717]/30 pb-2 focus-within:border-[#C65336]"
            >
              <Search
                className="h-4 w-4 shrink-0 text-[#77736D]"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                aria-label="Search experiences, venues, or sports"
                placeholder="Search live music, turfs, open mics, meetups…"
                className="w-full bg-transparent py-1.5 text-sm text-[#171717] placeholder:text-[#77736D] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold uppercase tracking-[0.1em] text-[#171717] transition-colors hover:text-[#C65336]"
              >
                <span>Search</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>

            {/* Primary & Secondary Editorial Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/explore"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#171717] px-6 text-xs font-semibold uppercase tracking-[0.1em] text-[#F4F1EA] transition-colors hover:bg-[#C65336]"
              >
                <span>Explore experiences</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/organiser/onboarding"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#D8D2C8] bg-[#FAF8F4] px-6 text-xs font-semibold uppercase tracking-[0.1em] text-[#171717] transition-colors hover:border-[#171717]"
              >
                <span>Host an experience</span>
              </Link>
            </div>
          </motion.div>

          {/* Right 7 Columns: Art-Directed Hero Film Frame */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-[#D8D2C8] bg-[#171717]">
              {!prefersReduced && heroVideoSrc && !videoError ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted={muted}
                  loop
                  playsInline
                  preload="metadata"
                  poster="/images/hero-vijayawada-night.jpg"
                  onError={() => setVideoError(true)}
                  className="h-full w-full object-cover"
                >
                  <source src={heroVideoSrc} type="video/mp4" />
                </video>
              ) : (
                <Image
                  src="/images/hero-vijayawada-night.jpg"
                  alt="Krishna Riverfront and Vijayawada at dusk"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                />
              )}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171717]/65 via-transparent to-transparent" />

              {/* Subtle Film Controls (Mute / Replay) */}
              {!prefersReduced && heroVideoSrc && !videoError ? (
                <div className="absolute right-3.5 bottom-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute hero film" : "Mute hero film"}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/25 bg-[#171717]/75 px-3 text-[11px] font-medium text-[#F4F1EA] backdrop-blur-sm transition-colors hover:bg-[#171717]"
                  >
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{muted ? "Sound off" : "Sound on"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={replayHeroVideo}
                    aria-label="Replay hero film"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-[#171717]/75 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:bg-[#171717]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {/* Caption / Featured Real Event Callout */}
              {featuredEvent && featuredSchedule ? (
                <Link
                  href={`/events/${featuredEvent.slug}`}
                  className="group absolute bottom-3.5 left-3.5 max-w-xs rounded-lg border border-white/20 bg-[#171717]/85 px-3.5 py-2.5 text-[#F4F1EA] backdrop-blur-sm transition-colors hover:border-[#C65336]"
                >
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#C65336]">
                    {featuredEvent.category.name} ·{" "}
                    {formatInrPrice(
                      featuredEvent.priceMode,
                      featuredEvent.priceAmountInr,
                    )}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs font-semibold">
                    {featuredEvent.title}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#A9A49B]">
                    <span>{featuredSchedule.dateLabel}</span>
                    <ArrowUpRight className="h-3 w-3 text-[#F4F1EA]" />
                  </p>
                </Link>
              ) : (
                <p className="font-mono-tech pointer-events-none absolute bottom-4 left-4 text-[10px] uppercase tracking-[0.16em] text-[#F4F1EA]/85">
                  Krishna Riverfront · Dusk Edition
                </p>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
