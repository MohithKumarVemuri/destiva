"use client";

import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

interface GalleryImage {
  id: string;
  storagePath: string;
  altText: string | null;
}

interface EventGalleryProps {
  images: GalleryImage[];
  eventTitle: string;
  locationLabel: string;
}

export function EventGallery({
  images,
  eventTitle,
  locationLabel,
}: EventGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((idx) =>
          idx === null ? null : (idx + 1) % images.length,
        );
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((idx) =>
          idx === null ? null : (idx - 1 + images.length) % images.length,
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, images.length]);

  if (images.length === 0) return null;

  const activeImage = activeIndex !== null ? images[activeIndex] : null;

  return (
    <>
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Photo gallery
          </h2>
          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            {images.length} {images.length === 1 ? "frame" : "frames"} · Click to inspect
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#101317] text-left focus:outline-none"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.storagePath}
                alt={img.altText ?? eventTitle}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
              />
              <span className="absolute right-2 bottom-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#101317]/80 text-[#F5F2EB] opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                <Expand className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <AnimatePresence>
        {activeImage && activeIndex !== null ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${eventTitle} gallery viewer`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex flex-col justify-between bg-[#101317]/95 p-4 text-[#F5F2EB] backdrop-blur-md sm:p-8"
            onClick={() => setActiveIndex(null)}
          >
            <div
              className="flex items-center justify-between gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono-tech rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-1 text-xs font-semibold text-[var(--accent-lime)]">
                  {activeIndex + 1} / {images.length}
                </span>
                <span className="hidden text-xs text-[var(--text-on-dark-muted)] sm:inline">
                  {eventTitle} · {locationLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3.5 py-1.5 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-coral)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Close (esc)
              </button>
            </div>

            <div
              className="relative mx-auto flex max-h-[76vh] w-full max-w-5xl items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              {images.length > 1 ? (
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setActiveIndex(
                      (activeIndex - 1 + images.length) % images.length,
                    )
                  }
                  className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-dark-strong)] bg-[#101317]/80 text-[#F5F2EB] hover:border-[var(--accent-lime)]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              ) : null}

              <motion.img
                key={activeImage.id}
                src={activeImage.storagePath}
                alt={activeImage.altText ?? eventTitle}
                initial={{ opacity: 0.4, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="max-h-[74vh] max-w-full rounded-2xl border border-[var(--border-dark-strong)] object-contain shadow-2xl"
              />

              {images.length > 1 ? (
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() =>
                    setActiveIndex((activeIndex + 1) % images.length)
                  }
                  className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-dark-strong)] bg-[#101317]/80 text-[#F5F2EB] hover:border-[var(--accent-lime)]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              ) : null}
            </div>

            <p className="text-center text-xs text-[var(--text-on-dark-muted)]">
              {activeImage.altText ?? eventTitle}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
