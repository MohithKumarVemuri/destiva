"use client";

import { ArrowRight, Play, Volume2, VolumeX, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const INTRO_SEEN_KEY = "destiva_intro_seen_v1";

interface IntroScene {
  id: string;
  eyebrow: string;
  headline: string;
  subline: string;
  imageSrc: string;
  imageAlt: string;
  durationMs: number;
}

const INTRO_SCENES: readonly IntroScene[] = [
  {
    id: "awakening",
    eyebrow: "Scene 00 · City Awakening",
    headline: "",
    subline: "",
    imageSrc: "/images/hero-vijayawada-night.jpg",
    imageAlt: "Vijayawada dusk skyline emerging from darkness",
    durationMs: 1100,
  },
  {
    id: "riverfront",
    eyebrow: "Scene 01 · Vijayawada",
    headline: "Above the Krishna River at dusk",
    subline: "Prakasam Barrage, riverside lanes, and the city after sunset.",
    imageSrc: "/images/hero-vijayawada-night.jpg",
    imageAlt: "Twilight view of Prakasam Barrage and the Krishna River in Vijayawada",
    durationMs: 1450,
  },
  {
    id: "experiences",
    eyebrow: "Scene 02 · Real City Life",
    headline: "Sports turfs, live music & local circles",
    subline: "Benz Circle · MG Road · Patamata · Labbipet",
    imageSrc: "/images/section-night-sports.jpg",
    imageAlt: "Floodlit evening sports turf and local social gatherings",
    durationMs: 1550,
  },
  {
    id: "wordmark",
    eyebrow: "Scene 03 · Welcome",
    headline: "DESTIVA",
    subline: "Curated city discovery across Vijayawada.",
    imageSrc: "/images/section-night-music.jpg",
    imageAlt: "Intimate live acoustic performance under courtyard lights",
    durationMs: 1250,
  },
  {
    id: "tagline",
    eyebrow: "Vijayawada Pilot",
    headline: "Your City. Your Next Experience.",
    subline: "Discover. Connect. Experience.",
    imageSrc: "/images/editorial-drives.jpg",
    imageAlt: "Morning riders along the Vijayawada riverside road",
    durationMs: 2000,
  },
];

/**
 * Non-blocking cinematic entry overlay for the homepage.
 * Renders the full homepage underneath immediately so SEO, reduced motion,
 * and fast navigation remain uninterrupted. Supports optional supplied MP4/WebM
 * video (`public/videos/destiva-intro.mp4`) with seamless photographic fallback.
 */
export function CinematicIntro({ cityName = "Vijayawada" }: { cityName?: string }) {
  const prefersReduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [videoAvailable, setVideoAvailable] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (prefersReduced) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const forceIntro = params.get("intro") === "1";
      const seen = window.localStorage.getItem(INTRO_SEEN_KEY);
      if (forceIntro || !seen) {
        const frame = window.requestAnimationFrame(() => setOpen(true));
        return () => window.cancelAnimationFrame(frame);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [prefersReduced]);

  useEffect(() => {
    function handleReplayEvent() {
      if (prefersReduced) return;
      setSceneIndex(0);
      setMuted(true);
      setOpen(true);
    }
    window.addEventListener("destiva:replay-intro", handleReplayEvent);
    return () => window.removeEventListener("destiva:replay-intro", handleReplayEvent);
  }, [prefersReduced]);

  useEffect(() => {
    if (!open || prefersReduced) return;
    const current = INTRO_SCENES[sceneIndex];
    if (!current) return;

    if (sceneIndex >= INTRO_SCENES.length - 1) {
      const finishTimer = window.setTimeout(() => {
        dismissIntro();
      }, current.durationMs);
      return () => window.clearTimeout(finishTimer);
    }

    const nextTimer = window.setTimeout(() => {
      setSceneIndex((prev) => Math.min(INTRO_SCENES.length - 1, prev + 1));
    }, current.durationMs);
    return () => window.clearTimeout(nextTimer);
  }, [open, sceneIndex, prefersReduced]);

  function dismissIntro() {
    try {
      window.localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Ignore storage access errors
    }
    setOpen(false);
  }

  function replayIntro() {
    setSceneIndex(0);
    setMuted(true);
    setOpen(true);
  }

  function toggleMute() {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  }

  const activeScene = INTRO_SCENES[sceneIndex] ?? INTRO_SCENES[0]!;

  return (
    <>
      {!open ? (
        <div className="border-b border-[var(--border-dark)] bg-[#101317] px-4 py-2 text-[#F5F2EB] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span className="font-mono-tech text-[11px] text-[var(--text-on-dark-muted)]">
              {cityName} Edition · Discover. Connect. Experience.
            </span>
            <button
              type="button"
              onClick={replayIntro}
              className="font-mono-tech inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-dark-strong)] bg-[#1B222A] px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-lime)] transition-colors hover:border-[var(--accent-lime)]"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              Watch intro
            </button>
          </div>
        </div>
      ) : null}

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="DESTIVA Vijayawada introduction"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#101114] text-[#F5F3EE]"
          >
            {/* Optional Supplied Video Asset with Seamless Photographic Fallback */}
            <div className="absolute inset-0">
              {videoAvailable ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted={muted}
                  playsInline
                  preload="metadata"
                  poster="/images/hero-vijayawada-night.jpg"
                  onError={() => setVideoAvailable(false)}
                  onEnded={dismissIntro}
                  className="h-full w-full object-cover opacity-55"
                >
                  <source src="/videos/destiva-intro.webm" type="video/webm" />
                  <source src="/videos/destiva-intro.mp4" type="video/mp4" />
                </video>
              ) : null}

              {activeScene.id === "awakening" ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#101114]">
                  <motion.div
                    initial={{ scaleX: 0, opacity: 0.2, x: "-35%" }}
                    animate={{ scaleX: 1, opacity: 1, x: "35%" }}
                    transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                    className="h-[2px] w-72 origin-left bg-gradient-to-r from-transparent via-[#E64A19] to-[#F5F3EE] shadow-[0_0_24px_rgba(230,74,25,0.65)] sm:w-[28rem]"
                  />
                </div>
              ) : null}

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeScene.id}
                  initial={{ opacity: activeScene.id === "awakening" ? 0.05 : 0.35, scale: 1.05 }}
                  animate={{
                    opacity:
                      activeScene.id === "awakening"
                        ? 0.08
                        : videoAvailable
                          ? 0.35
                          : 0.72,
                    scale: 1,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0"
                >
                  <Image
                    src={activeScene.imageSrc}
                    alt={activeScene.imageAlt}
                    fill
                    priority
                    sizes="100vw"
                    className="object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0B0E11] via-[#0B0E11]/55 to-[#0B0E11]/75"
              />
            </div>

            {/* Top Controls: Mute/Unmute & Skip */}
            <div className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 pt-5 sm:px-6 lg:px-8">
              <span className="font-mono-tech text-xs font-bold uppercase tracking-[0.22em] text-[#F5F2EB]">
                DESTIVA
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={muted ? "Unmute audio" : "Mute audio"}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/20 bg-[#101317]/75 px-3 text-xs font-semibold text-[#F5F2EB] backdrop-blur-sm transition-colors hover:border-[var(--accent-lime)]"
                >
                  {muted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[var(--accent-lime)]" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {muted ? "Muted" : "Sound on"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={dismissIntro}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/20 bg-[#101317]/80 px-4 text-xs font-semibold text-[#F5F2EB] backdrop-blur-sm transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
                >
                  <span>Skip intro</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Center Scene Storytelling */}
            <div className="relative z-10 mx-auto w-full max-w-4xl px-4 text-center sm:px-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeScene.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4"
                >
                  <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-lime)]">
                    {activeScene.eyebrow}
                  </p>
                  <h2
                    className={`font-display font-extrabold tracking-tight text-[#F5F2EB] ${
                      activeScene.id === "wordmark"
                        ? "text-5xl tracking-[0.18em] sm:text-7xl"
                        : "text-3xl sm:text-5xl lg:text-6xl"
                    }`}
                  >
                    {activeScene.headline}
                  </h2>
                  <p className="mx-auto max-w-xl text-sm text-[#CBD3DA] sm:text-base">
                    {activeScene.subline}
                  </p>

                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={dismissIntro}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent-coral)] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)]"
                    >
                      <span>Explore {cityName}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Bottom Progress Indicators */}
            <div className="relative z-10 mx-auto flex w-full max-w-md items-center gap-2 px-4 pb-6">
              {INTRO_SCENES.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  aria-label={`Jump to scene ${idx + 1}`}
                  onClick={() => setSceneIndex(idx)}
                  className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"
                >
                  <span
                    className={`block h-full transition-all duration-300 ${
                      idx <= sceneIndex
                        ? "w-full bg-[var(--accent-lime)]"
                        : "w-0 bg-transparent"
                    }`}
                  />
                </button>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
