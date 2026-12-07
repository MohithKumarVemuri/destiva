"use client";

import {
  CalendarDays,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type {
  CategoryNode,
  LocalitySummary,
} from "@/server/modules/taxonomy/service";

interface SuggestionState {
  events: Array<{
    title: string;
    slug: string;
    venueName: string;
    localityName: string | null;
  }>;
  categories: Array<{ name: string; slug: string }>;
  localities: Array<{ name: string; slug: string }>;
}

export interface ExploreFilterValues {
  q: string;
  category: string;
  locality: string;
  date: string;
  from: string;
  to: string;
  price: string;
  maxPrice: string;
  setting: string;
  availableOnly: boolean;
  sort: string;
  view: "grid" | "list";
}

interface ExploreFiltersProps {
  categories: CategoryNode[];
  localities: LocalitySummary[];
  initialValues: ExploreFilterValues;
  basePath?: string;
}

export function ExploreFilters({
  categories,
  localities,
  initialValues,
  basePath = "/explore",
}: ExploreFiltersProps) {
  const router = useRouter();
  const [values, setValues] = useState<ExploreFilterValues>(initialValues);

  const hasSecondaryFilters = Boolean(
    initialValues.category ||
    initialValues.locality ||
    (initialValues.price && initialValues.price !== "all") ||
    initialValues.maxPrice ||
    (initialValues.setting && initialValues.setting !== "all") ||
    initialValues.availableOnly ||
    (initialValues.sort && initialValues.sort !== "recommended"),
  );

  const [showFilters, setShowFilters] = useState(hasSecondaryFilters);
  const [showCustomDate, setShowCustomDate] = useState(
    initialValues.date === "custom" ||
    Boolean(initialValues.from || initialValues.to),
  );
  const [suggestions, setSuggestions] = useState<SuggestionState | null>(null);
  const [openSuggestions, setOpenSuggestions] = useState(false);

  useEffect(() => {
    const trimmed = values.q.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/events/suggestions?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const json = (await res.json()) as SuggestionState;
        setSuggestions(json);
      } catch {
        // Abort or transient error
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [values.q]);

  const activeSuggestions =
    values.q.trim().length >= 2 ? suggestions : null;

  const hasSuggestionItems = Boolean(
    activeSuggestions &&
      (activeSuggestions.events.length > 0 ||
        activeSuggestions.categories.length > 0 ||
        activeSuggestions.localities.length > 0),
  );

  function pushParams(next: ExploreFilterValues) {
    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.category) params.set("category", next.category);
    if (next.locality) params.set("locality", next.locality);
    if (next.date) params.set("date", next.date);
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.price && next.price !== "all") params.set("price", next.price);
    if (next.maxPrice.trim()) params.set("maxPrice", next.maxPrice.trim());
    if (next.setting && next.setting !== "all") params.set("setting", next.setting);
    if (next.availableOnly) params.set("availableOnly", "true");
    if (next.sort && next.sort !== "recommended") params.set("sort", next.sort);
    if (next.view === "list") params.set("view", "list");

    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    pushParams(values);
  }

  function handleReset() {
    const cleared: ExploreFilterValues = {
      q: "",
      category: "",
      locality: "",
      date: "",
      from: "",
      to: "",
      price: "all",
      maxPrice: "",
      setting: "all",
      availableOnly: false,
      sort: "recommended",
      view: values.view,
    };
    setValues(cleared);
    setShowCustomDate(false);
    pushParams(cleared);
  }

  function applyDatePreset(preset: string) {
    const isSame = values.date === preset;
    const nextDate = isSame ? "" : preset;
    const next: ExploreFilterValues = {
      ...values,
      date: nextDate,
      from: "",
      to: "",
    };
    setShowCustomDate(false);
    setValues(next);
    pushParams(next);
  }

  function applyQuickCategory(slug: string) {
    const nextCategory = values.category === slug ? "" : slug;
    const next = { ...values, category: nextCategory };
    setValues(next);
    pushParams(next);
  }

  function switchView(viewMode: "grid" | "list") {
    if (values.view === viewMode) return;
    const next = { ...values, view: viewMode };
    setValues(next);
    pushParams(next);
  }

  const activeCount = [
    values.category,
    values.locality,
    values.price && values.price !== "all" ? values.price : "",
    values.maxPrice,
    values.setting && values.setting !== "all" ? values.setting : "",
    values.availableOnly ? "1" : "",
    values.sort && values.sort !== "recommended" ? values.sort : "",
  ].filter(Boolean).length;

  const hasAnyActive =
    activeCount > 0 ||
    Boolean(values.q || values.date || values.from || values.to);

  return (
    <div className="space-y-3">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-paper)] p-4 shadow-sm"
      >
        {/* Top Search & Action Bar */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="explore-search-q" className="relative block">
              <span className="sr-only">Search experiences, sports, or venues</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--accent-coral)]"
                aria-hidden="true"
              />
              <input
                id="explore-search-q"
                name="q"
                type="search"
                autoComplete="off"
                value={values.q}
                onFocus={() => setOpenSuggestions(true)}
                onBlur={() => setTimeout(() => setOpenSuggestions(false), 160)}
                onChange={(e) => {
                  setValues({ ...values, q: e.target.value });
                  setOpenSuggestions(true);
                }}
                placeholder="Search cricket turf, karaoke, Kanuru, venues..."
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--surface-midnight)] focus:bg-white focus:outline-none"
              />
            </label>

            {openSuggestions && hasSuggestionItems && activeSuggestions ? (
              <div
                role="listbox"
                aria-label="Search suggestions"
                className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-white p-2 text-xs shadow-xl"
              >
                {activeSuggestions.events.map((ev) => (
                  <button
                    key={ev.slug}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenSuggestions(false);
                      router.push(`/events/${ev.slug}`);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="truncate font-semibold text-[var(--text-primary)]">
                      {ev.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                      {ev.localityName ?? ev.venueName}
                    </span>
                  </button>
                ))}
                {activeSuggestions.localities.map((loc) => (
                  <button
                    key={loc.slug}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenSuggestions(false);
                      const next = { ...values, q: "", locality: loc.slug };
                      setValues(next);
                      pushParams(next);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {loc.name}
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase text-[var(--accent-coral-ink)]">
                      Neighbourhood
                    </span>
                  </button>
                ))}
                {activeSuggestions.categories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setOpenSuggestions(false);
                      const next = { ...values, q: "", category: cat.slug };
                      setValues(next);
                      pushParams(next);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {cat.name}
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase text-[#153D32]">
                      Category
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "today", label: "Today" },
              { key: "tomorrow", label: "Tomorrow" },
              { key: "weekend", label: "Weekend" },
            ].map((chip) => {
              const active = values.date === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => applyDatePreset(chip.key)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[var(--surface-midnight)] bg-[var(--surface-midnight)] text-[var(--accent-lime)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {chip.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              aria-expanded={showFilters}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                showFilters || activeCount > 0
                  ? "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--surface-paper)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters{activeCount > 0 ? ` (${activeCount})` : ""}
            </button>

            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--accent-coral)] px-5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)]"
            >
              Search
            </button>

            {/* Animated Grid / List View Switcher */}
            <div
              role="group"
              aria-label="Layout view"
              className="relative ml-auto inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 lg:ml-0"
            >
              {(["grid", "list"] as const).map((mode) => {
                const active = values.view === mode;
                const Icon = mode === "grid" ? LayoutGrid : List;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => switchView(mode)}
                    aria-pressed={active}
                    aria-label={`${mode === "grid" ? "Grid" : "List"} view`}
                    className={`relative z-10 inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md transition-colors ${
                      active
                        ? "text-[#101317]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="explore-view-pill"
                        className="absolute inset-0 -z-10 rounded-md bg-[var(--accent-lime)] shadow-xs"
                        transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      />
                    ) : null}
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Horizontal Quick Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] pt-3 no-scrollbar">
          <button
            type="button"
            onClick={() => applyQuickCategory("")}
            className={`inline-flex min-h-[36px] shrink-0 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
              !values.category
                ? "bg-[var(--surface-midnight)] text-[var(--accent-lime)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            All
          </button>
          {categories.slice(0, 10).map((cat) => {
            const active = values.category === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => applyQuickCategory(cat.slug)}
                className={`inline-flex min-h-[36px] shrink-0 items-center rounded-lg px-3 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--accent-coral)] font-semibold text-[#101317]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Animated Collapsible Dense Filter Matrix */}
        <AnimatePresence initial={false}>
          {showFilters ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <label
                    htmlFor="explore-filter-category"
                    className="font-mono-tech block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
                  >
                    Category
                    <select
                      id="explore-filter-category"
                      name="category"
                      value={values.category}
                      onChange={(e) => {
                        const next = { ...values, category: e.target.value };
                        setValues(next);
                        pushParams(next);
                      }}
                      className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-sans text-xs font-medium text-[var(--text-primary)]"
                    >
                      <option value="">All categories</option>
                      {categories.map((cat) => (
                        <optgroup key={cat.id} label={cat.name}>
                          <option value={cat.slug}>All {cat.name}</option>
                          {cat.subcategories.map((sub) => (
                            <option key={sub.id} value={sub.slug}>
                              {sub.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>

                  <label
                    htmlFor="explore-filter-locality"
                    className="font-mono-tech block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
                  >
                    Neighbourhood
                    <select
                      id="explore-filter-locality"
                      name="locality"
                      value={values.locality}
                      onChange={(e) => {
                        const next = { ...values, locality: e.target.value };
                        setValues(next);
                        pushParams(next);
                      }}
                      className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-sans text-xs font-medium text-[var(--text-primary)]"
                    >
                      <option value="">All neighbourhoods</option>
                      {localities.map((loc) => (
                        <option key={loc.id} value={loc.slug}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label
                    htmlFor="explore-filter-price"
                    className="font-mono-tech block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
                  >
                    Price
                    <select
                      id="explore-filter-price"
                      name="price"
                      value={values.price}
                      onChange={(e) => {
                        const next = { ...values, price: e.target.value };
                        setValues(next);
                        pushParams(next);
                      }}
                      className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-sans text-xs font-medium text-[var(--text-primary)]"
                    >
                      <option value="all">Free &amp; Paid</option>
                      <option value="free">Free only</option>
                      <option value="paid">Paid only</option>
                    </select>
                  </label>

                  <label
                    htmlFor="explore-filter-max-price"
                    className="font-mono-tech block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
                  >
                    Max price (₹)
                    <input
                      id="explore-filter-max-price"
                      name="maxPrice"
                      type="number"
                      min={0}
                      step={50}
                      value={values.maxPrice}
                      onChange={(e) =>
                        setValues({ ...values, maxPrice: e.target.value })
                      }
                      placeholder="e.g. 500"
                      className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-sans text-xs font-medium text-[var(--text-primary)]"
                    />
                  </label>

                  <label
                    htmlFor="explore-filter-setting"
                    className="font-mono-tech block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
                  >
                    Setting
                    <select
                      id="explore-filter-setting"
                      name="setting"
                      value={values.setting}
                      onChange={(e) => {
                        const next = { ...values, setting: e.target.value };
                        setValues(next);
                        pushParams(next);
                      }}
                      className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-sans text-xs font-medium text-[var(--text-primary)]"
                    >
                      <option value="all">Indoor &amp; Outdoor</option>
                      <option value="indoor">Indoor</option>
                      <option value="outdoor">Outdoor</option>
                    </select>
                  </label>

                  <label
                    htmlFor="explore-filter-sort"
                    className="font-mono-tech block text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
                  >
                    Sort by
                    <select
                      id="explore-filter-sort"
                      name="sort"
                      value={values.sort}
                      onChange={(e) => {
                        const next = { ...values, sort: e.target.value };
                        setValues(next);
                        pushParams(next);
                      }}
                      className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 font-sans text-xs font-medium text-[var(--text-primary)]"
                    >
                      <option value="recommended">Recommended</option>
                      <option value="popular">Popular (bookings)</option>
                      <option value="soonest">Soonest</option>
                      <option value="nearest">Nearest to selected area</option>
                      <option value="price_asc">Price: low to high</option>
                    </select>
                  </label>
                </div>

                {showCustomDate ? (
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:grid-cols-2">
                    <label
                      htmlFor="explore-filter-from"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      From date
                      <input
                        id="explore-filter-from"
                        name="from"
                        type="date"
                        value={values.from}
                        onChange={(e) =>
                          setValues({
                            ...values,
                            date: "custom",
                            from: e.target.value,
                          })
                        }
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <label
                      htmlFor="explore-filter-to"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      To date
                      <input
                        id="explore-filter-to"
                        name="to"
                        type="date"
                        value={values.to}
                        onChange={(e) =>
                          setValues({
                            ...values,
                            date: "custom",
                            to: e.target.value,
                          })
                        }
                        className="mt-1 block min-h-[38px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <label
                      htmlFor="explore-filter-available"
                      className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]"
                    >
                      <input
                        id="explore-filter-available"
                        name="availableOnly"
                        type="checkbox"
                        checked={values.availableOnly}
                        onChange={(e) => {
                          const next = {
                            ...values,
                            availableOnly: e.target.checked,
                          };
                          setValues(next);
                          pushParams(next);
                        }}
                        className="h-4 w-4 rounded-xs border-[var(--border-strong)] accent-[#101317]"
                      />
                      <span>Available spots only</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomDate((prev) => !prev);
                        setValues({ ...values, date: "custom" });
                      }}
                      className="text-xs font-semibold text-[var(--accent-coral-ink)] hover:underline"
                    >
                      {showCustomDate ? "Hide custom dates" : "Pick custom dates"}
                    </button>
                  </div>

                  {hasAnyActive ? (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-coral-ink)] hover:underline"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Clear all filters
                    </button>
                  ) : null}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </form>
    </div>
  );
}
