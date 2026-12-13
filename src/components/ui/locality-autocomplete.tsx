"use client";

import { ChevronDown, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { matchLocalityScore } from "@/lib/location/locality-match";
import type { LocalitySummary } from "@/server/modules/taxonomy/service";

interface LocalityAutocompleteProps {
  localities: LocalitySummary[];
  cityName: string;
  value: string;
  onChange: (slug: string, customAreaLabel?: string) => void;
  allowOtherLocation?: boolean;
  otherLocationValue?: string;
  onOtherLocationChange?: (val: string) => void;
  placeholder?: string;
  label?: string;
  emptyOptionLabel?: string;
  compact?: boolean;
}

/**
 * Accessible searchable locality combobox supporting partial, fuzzy,
 * keyboard arrow navigation, touch selection, and optional "Other location".
 */
export function LocalityAutocomplete({
  localities,
  cityName,
  value,
  onChange,
  allowOtherLocation = false,
  otherLocationValue = "",
  onOtherLocationChange,
  placeholder = "Search locality (e.g. Benz Circle, Patamata, Gunadala)...",
  label = "Neighbourhood / locality",
  emptyOptionLabel = "All neighbourhoods",
  compact = false,
}: LocalityAutocompleteProps) {
  const listId = useId();
  const inputId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  const selectedLocality = useMemo(
    () => localities.find((l) => l.slug === value) ?? null,
    [localities, value],
  );

  const [isOtherSelected, setIsOtherSelected] = useState(
    Boolean(!value && otherLocationValue),
  );
  const [editingQuery, setEditingQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const query =
    editingQuery !== null
      ? editingQuery
      : selectedLocality
        ? selectedLocality.name
        : isOtherSelected && !value
          ? "Other location"
          : "";

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: globalThis.MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingQuery(null);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const filteredLocalities = useMemo(() => {
    const q = query.trim();
    if (!q || (selectedLocality && q === selectedLocality.name)) {
      return localities;
    }
    return localities
      .map((loc) => ({ loc, score: matchLocalityScore(loc.name, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.loc.name.localeCompare(b.loc.name))
      .map((x) => x.loc);
  }, [localities, query, selectedLocality]);

  const options = useMemo(() => {
    const items: Array<{
      key: string;
      kind: "all" | "locality" | "other";
      slug: string;
      label: string;
      sublabel: string;
    }> = [];

    if (!allowOtherLocation) {
      items.push({
        key: "__all__",
        kind: "all",
        slug: "",
        label: emptyOptionLabel,
        sublabel: cityName,
      });
    }

    for (const loc of filteredLocalities) {
      items.push({
        key: loc.id,
        kind: "locality",
        slug: loc.slug,
        label: loc.name,
        sublabel: cityName,
      });
    }

    if (allowOtherLocation) {
      items.push({
        key: "__other__",
        kind: "other",
        slug: "",
        label: "Other location (unlisted area)",
        sublabel: `Custom area in ${cityName}`,
      });
    }

    return items;
  }, [allowOtherLocation, emptyOptionLabel, cityName, filteredLocalities]);

  function selectOption(opt: (typeof options)[number]) {
    if (opt.kind === "other") {
      setIsOtherSelected(true);
      setEditingQuery(null);
      onChange("", otherLocationValue);
    } else if (opt.kind === "all") {
      setIsOtherSelected(false);
      setEditingQuery(null);
      onChange("");
    } else {
      setIsOtherSelected(false);
      setEditingQuery(null);
      onOtherLocationChange?.("");
      onChange(opt.slug);
    }
    setOpen(false);
  }

  function clearSelection() {
    setIsOtherSelected(false);
    setEditingQuery("");
    onOtherLocationChange?.("");
    onChange("");
    setActiveIndex(0);
    setOpen(true);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(options.length - 1, prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = options[activeIndex];
      if (target) selectOption(target);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative space-y-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && options[activeIndex] ? `${listId}-${activeIndex}` : undefined
          }
          value={query}
          onFocus={() => {
            setOpen(true);
            setActiveIndex(0);
          }}
          onChange={(e) => {
            setEditingQuery(e.target.value);
            setIsOtherSelected(false);
            setOpen(true);
            setActiveIndex(0);
            if (e.target.value === "") {
              onChange("");
            }
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`block w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pr-16 pl-9 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--surface-midnight)] focus:bg-white focus:outline-none ${
            compact ? "min-h-[38px] text-xs font-medium" : "min-h-[44px] text-sm"
          }`}
        />

        <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
          {query || value || isOtherSelected ? (
            <button
              type="button"
              onClick={clearSelection}
              aria-label="Clear locality"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle localities list"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>

        {open ? (
          <ul
            id={listId}
            role="listbox"
            className="absolute right-0 left-0 z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-white p-1.5 text-xs shadow-xl"
          >
            {options.length === 0 ? (
              <li className="px-3 py-2.5 text-[var(--text-muted)]">
                No matching localities found in {cityName}.
              </li>
            ) : (
              options.map((opt, idx) => {
                const isSelected =
                  (opt.kind === "locality" && opt.slug === value) ||
                  (opt.kind === "other" && isOtherSelected) ||
                  (opt.kind === "all" && !value && !isOtherSelected);
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={opt.key}
                    id={`${listId}-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectOption(opt);
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors ${
                      isActive
                        ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                        : "text-[var(--text-primary)]"
                    } ${isSelected ? "font-bold" : "font-medium"}`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]" />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    <span className="font-mono-tech shrink-0 text-[10px] uppercase text-[var(--text-muted)]">
                      {opt.sublabel}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        ) : null}
      </div>

      {allowOtherLocation && isOtherSelected ? (
        <input
          type="text"
          value={otherLocationValue}
          onChange={(e) => onOtherLocationChange?.(e.target.value)}
          placeholder={`Enter area / landmark name in ${cityName} (stored in venue address)`}
          className="block min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
        />
      ) : null}
    </div>
  );
}
