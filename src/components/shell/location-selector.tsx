"use client";

import { Check, ChevronDown, MapPin } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type {
  CityWithLocalities,
  LocalitySummary,
} from "@/server/modules/taxonomy/service";

interface LocationSelectorProps {
  cities: CityWithLocalities[];
  selectedCity: CityWithLocalities | null;
  selectedLocality: LocalitySummary | null;
}

export function LocationSelector({
  cities,
  selectedCity,
  selectedLocality,
}: LocationSelectorProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCities = cities.filter((c) => c.isActive);
  const upcomingCities = cities.filter((c) => !c.isActive);

  async function applyLocation(citySlug: string, localitySlug: string | null) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/preferences/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citySlug, localitySlug }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error || "Could not update location.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error while saving location.");
    } finally {
      setSaving(false);
    }
  }

  const label = selectedLocality
    ? `${selectedLocality.name}, ${selectedCity?.name ?? ""}`
    : selectedCity?.name ?? "Select city";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--border-dark-strong)] bg-[var(--surface-slate)]/90 px-2.5 py-1.5 text-xs font-medium text-[var(--text-on-dark)] transition-colors hover:border-[var(--accent-coral)] sm:gap-1.5 sm:px-3 sm:text-[13px]"
      >
        <MapPin
          className="h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]"
          aria-hidden="true"
        />
        <span className="max-w-[90px] truncate sm:max-w-[190px]">{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-on-dark-muted)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open ? (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="Close location selector"
              className="fixed inset-0 z-40 cursor-default bg-black/45 backdrop-blur-[2px]"
              onClick={() => setOpen(false)}
            />
            <motion.div
              role="dialog"
              aria-label="Choose city and locality"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-x-4 top-[72px] z-50 w-auto max-h-[calc(100vh-96px)] overflow-y-auto rounded-2xl border border-[var(--border-dark-strong)] bg-[var(--surface-midnight)] p-4 text-[var(--text-on-dark)] shadow-2xl sm:inset-x-auto sm:max-h-none sm:overflow-visible sm:absolute sm:left-0 sm:top-11 sm:w-[370px]"
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                  Active City
                </p>
                {saving ? (
                  <span className="font-mono-tech text-[11px] font-medium text-[var(--accent-lime)]">
                    Updating…
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {activeCities.map((city) => {
                  const isSelected = selectedCity?.id === city.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      disabled={saving}
                      onClick={() => applyLocation(city.slug, null)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        isSelected
                          ? "bg-[var(--accent-lime)] text-[var(--surface-midnight)]"
                          : "border border-[var(--border-dark)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] hover:border-[var(--border-dark-strong)]"
                      }`}
                    >
                      {isSelected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                      {city.name}
                    </button>
                  );
                })}
              </div>

              {selectedCity && selectedCity.localities.length > 0 ? (
                <div className="mt-4 border-t border-[var(--border-dark)] pt-3">
                  <p className="mb-2 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                    Neighbourhoods in {selectedCity.name}
                  </p>
                  <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => applyLocation(selectedCity.slug, null)}
                      className={`rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                        !selectedLocality
                          ? "bg-[var(--accent-coral)] font-semibold text-[var(--surface-midnight)]"
                          : "bg-[var(--surface-slate)] text-[var(--text-on-dark-muted)] hover:text-[var(--text-on-dark)]"
                      }`}
                    >
                      All of {selectedCity.name}
                    </button>
                    {selectedCity.localities.map((loc) => {
                      const isLocSelected = selectedLocality?.id === loc.id;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          disabled={saving}
                          onClick={() => applyLocation(selectedCity.slug, loc.slug)}
                          className={`truncate rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                            isLocSelected
                              ? "bg-[var(--accent-coral)] font-semibold text-[var(--surface-midnight)]"
                              : "bg-[var(--surface-slate)] text-[var(--text-on-dark-muted)] hover:text-[var(--text-on-dark)]"
                          }`}
                        >
                          {loc.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {upcomingCities.length > 0 ? (
                <div className="mt-4 border-t border-[var(--border-dark)] pt-3">
                  <p className="mb-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                    Expanding Next
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {upcomingCities.map((city) => (
                      <Link
                        key={city.id}
                        href={`/cities/${city.slug}`}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center rounded-full border border-dashed border-[var(--border-dark-strong)] px-2.5 py-0.5 text-[11px] text-[var(--text-on-dark-muted)] transition-colors hover:border-[var(--accent-lime)] hover:text-[var(--text-on-dark)]"
                      >
                        {city.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-xs text-[var(--status-danger-fg)]"
                >
                  {error}
                </p>
              ) : null}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
