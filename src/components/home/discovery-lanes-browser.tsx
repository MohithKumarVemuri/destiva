"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight, Compass } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { SpatialTiltCard } from "@/components/motion/primitives";
import { EDITORIAL_VISUALS } from "@/config/editorial-media";

export interface DiscoveryLaneItem {
  id: string;
  label: string;
  href: string;
  visualKey: keyof typeof EDITORIAL_VISUALS;
  liveCount: number;
  summary: string;
}

interface DiscoveryLanesBrowserProps {
  cityName: string;
  totalLiveCount: number;
  weekendCount: number;
  categoryCounts: Record<string, number>;
}

export function DiscoveryLanesBrowser({
  cityName,
  totalLiveCount,
  weekendCount,
  categoryCounts,
}: DiscoveryLanesBrowserProps) {
  const prefersReduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string>("whats-on");
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const scrollStartLeftRef = useRef(0);

  const lanes: DiscoveryLaneItem[] = [
    {
      id: "whats-on",
      label: "What's On",
      href: "/explore",
      visualKey: "hero",
      liveCount: totalLiveCount,
      summary: `Live and upcoming verified sessions across ${cityName}.`,
    },
    {
      id: "music-nightlife",
      label: "Music & Nightlife",
      href: "/categories/music-live",
      visualKey: "music-live",
      liveCount: categoryCounts["music-live"] ?? 0,
      summary: "Acoustic sets, courtyard sound, and late-evening gigs.",
    },
    {
      id: "sports",
      label: "Sports",
      href: "/categories/sports",
      visualKey: "sports",
      liveCount: categoryCounts["sports"] ?? 0,
      summary: "Floodlit box cricket, badminton courts, and pickleball.",
    },
    {
      id: "karaoke",
      label: "Karaoke",
      href: "/categories/karaoke-open-mic",
      visualKey: "karaoke-open-mic",
      liveCount: categoryCounts["karaoke-open-mic"] ?? 0,
      summary: "Open mics, spoken word, and neighbourhood sing-alongs.",
    },
    {
      id: "communities",
      label: "Communities",
      href: "/categories/meetups-community",
      visualKey: "meetups-community",
      liveCount: categoryCounts["meetups-community"] ?? 0,
      summary: "Board game tables, book clubs, and local hobby circles.",
    },
    {
      id: "weekend",
      label: "Weekend Experiences",
      href: "/explore?date=weekend",
      visualKey: "drives-outdoor",
      liveCount: weekendCount,
      summary: "Dawn riverfront rides, outdoor trails, and weekend plans.",
    },
  ];

  function scrollTrack(direction: "prev" | "next") {
    const el = trackRef.current;
    if (!el) return;
    const offset = direction === "next" ? 360 : -360;
    el.scrollBy({
      left: offset,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  }

  function focusLane(id: string, index: number) {
    setActiveId(id);
    const el = trackRef.current;
    if (!el) return;
    const card = el.children[index] as HTMLElement | undefined;
    if (!card) return;
    card.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      inline: "start",
      block: "nearest",
    });
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const el = trackRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    dragStartXRef.current = event.clientX;
    scrollStartLeftRef.current = el.scrollLeft;
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!isDraggingRef.current || !trackRef.current) return;
    const delta = event.clientX - dragStartXRef.current;
    trackRef.current.scrollLeft = scrollStartLeftRef.current - delta;
  }

  function handlePointerUp() {
    isDraggingRef.current = false;
  }

  return (
    <section
      aria-labelledby="discovery-lanes-browser-heading"
      className="border-b border-[var(--border-dark)] bg-[#101114] py-12 text-[#F5F3EE] sm:py-14"
    >
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono-tech inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-lime)]">
              <Compass className="h-3.5 w-3.5 text-[var(--accent-coral)]" aria-hidden="true" />
              Interactive City Browser
            </p>
            <h2
              id="discovery-lanes-browser-heading"
              className="font-display text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-3xl"
            >
              Explore {cityName} by mood
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollTrack("prev")}
              aria-label="Scroll discovery lanes left"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-dark-strong)] bg-[#1B222A] text-[#F5F3EE] transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack("next")}
              aria-label="Scroll discovery lanes right"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-dark-strong)] bg-[#1B222A] text-[#F5F3EE] transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Category Quick-Jump Tabs */}
        <div
          role="tablist"
          aria-label="Experience categories"
          className="flex flex-wrap gap-2"
        >
          {lanes.map((lane, idx) => {
            const isActive = lane.id === activeId;
            return (
              <button
                key={lane.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => focusLane(lane.id, idx)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "border-[var(--accent-coral)] bg-[var(--accent-coral)] text-[#101114]"
                    : "border-[var(--border-dark)] bg-[#181B20] text-[#CBD3DA] hover:border-[var(--border-dark-strong)] hover:text-[#F5F3EE]"
                }`}
              >
                <span>{lane.label}</span>
                <span
                  className={`font-mono-tech text-[10px] ${
                    isActive ? "text-[#101114]/80" : "text-[#8E9AA5]"
                  }`}
                >
                  {lane.liveCount > 0 ? lane.liveCount : "Soon"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Horizontal Spatial Card Rail */}
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {lanes.map((lane) => {
            const visual = EDITORIAL_VISUALS[lane.visualKey] ?? EDITORIAL_VISUALS.hero;
            return (
              <motion.div
                key={lane.id}
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35 }}
                className="w-[82vw] shrink-0 snap-start sm:w-[340px] lg:w-[360px]"
              >
                <SpatialTiltCard maxTilt={3} className="h-full">
                  <Link
                    href={lane.href}
                    draggable={false}
                    className="group/card relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-dark-strong)] bg-[#181B20] p-5 transition-colors hover:border-[var(--accent-lime)]/60"
                  >
                    <div className="absolute inset-0">
                      <Image
                        src={visual.src}
                        alt={visual.alt}
                        fill
                        sizes="(max-width: 640px) 82vw, 360px"
                        style={{ objectPosition: visual.objectPosition ?? "center center" }}
                        className="object-cover opacity-55 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.06]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#101114] via-[#101114]/55 to-[#101114]/30" />
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="font-mono-tech rounded-sm bg-[#101114]/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
                        {lane.liveCount > 0
                          ? `${lane.liveCount} live`
                          : "Onboarding hosts"}
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#101114]/75 text-[#F5F3EE] transition-colors group-hover/card:border-[var(--accent-coral)] group-hover/card:bg-[var(--accent-coral)] group-hover/card:text-[#101114]">
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="relative z-10 space-y-1.5 pt-16">
                      <h3 className="font-display text-xl font-bold text-[#F5F3EE] transition-colors group-hover/card:text-[var(--accent-lime)]">
                        {lane.label}
                      </h3>
                      <p className="line-clamp-2 text-xs leading-relaxed text-[#CBD3DA]">
                        {lane.summary}
                      </p>
                    </div>
                  </Link>
                </SpatialTiltCard>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
