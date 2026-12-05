"use client";

import { Check, ChevronDown, MapPin } from "lucide-react";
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
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] sm:text-[13px]"
      >
        <MapPin
          className="h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]"
          aria-hidden="true"
        />
        <span className="max-w-[130px] truncate sm:max-w-[200px]">{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close location selector"
            className="fixed inset-0 z-40 cursor-default bg-black/20"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Choose city and locality"
            className="absolute left-0 top-11 z-50 w-[min(92vw,360px)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 shadow-lg"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Active City
              </p>
              {saving ? (
                <span className="text-xs font-medium text-[var(--brand-primary)]">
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
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? "bg-[var(--brand-primary)] text-[var(--text-inverse)]"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {isSelected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                    {city.name}
                  </button>
                );
              })}
            </div>

            {selectedCity && selectedCity.localities.length > 0 ? (
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <p className="mb-2 font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Neighbourhoods in {selectedCity.name}
                </p>
                <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => applyLocation(selectedCity.slug, null)}
                    className={`rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                      !selectedLocality
                        ? "bg-[var(--bg-secondary)] font-semibold text-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]"
                        : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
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
                        className={`truncate rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                          isLocSelected
                            ? "bg-[var(--bg-secondary)] font-semibold text-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]"
                            : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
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
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <p className="mb-1.5 font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  Expanding Next
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {upcomingCities.map((city) => (
                    <span
                      key={city.id}
                      className="inline-flex items-center rounded-md border border-dashed border-[var(--border-strong)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]"
                    >
                      {city.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="mt-3 rounded-md bg-[var(--status-danger-bg)] px-2.5 py-1.5 text-xs text-[var(--status-danger-fg)]"
              >
                {error}
              </p>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
