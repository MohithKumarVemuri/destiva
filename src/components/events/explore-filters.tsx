"use client";

import {
  CalendarDays,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  CategoryNode,
  LocalitySummary,
} from "@/server/modules/taxonomy/service";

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
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
      >
        {/* Top Search & Action Bar */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search experiences, sports, or venues</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={values.q}
              onChange={(e) => setValues({ ...values, q: e.target.value })}
              placeholder="Search cricket turf, karaoke, filter coffee, venues..."
              className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
            />
          </label>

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
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--text-inverse)]"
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
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                showFilters || activeCount > 0
                  ? "border-[var(--brand-primary)] bg-[var(--bg-secondary)] text-[var(--brand-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters{activeCount > 0 ? ` (${activeCount})` : ""}
            </button>

            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center justify-center rounded-md bg-[var(--brand-primary)] px-4 text-xs font-semibold text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              Search
            </button>

            {/* Grid / List View Switcher */}
            <div
              role="group"
              aria-label="Layout view"
              className="ml-auto inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 lg:ml-0"
            >
              <button
                type="button"
                onClick={() => switchView("grid")}
                aria-pressed={values.view === "grid"}
                aria-label="Grid view"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-sm transition-colors ${
                  values.view === "grid"
                    ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => switchView("list")}
                aria-pressed={values.view === "list"}
                aria-label="List view"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-sm transition-colors ${
                  values.view === "list"
                    ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-2xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Quick Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] pt-3 no-scrollbar">
          <button
            type="button"
            onClick={() => applyQuickCategory("")}
            className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              !values.category
                ? "bg-[var(--brand-primary)] text-[var(--text-inverse)]"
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
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-secondary)] font-semibold text-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Expandable Dense Filter Matrix */}
        {showFilters ? (
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Category
                <select
                  value={values.category}
                  onChange={(e) => {
                    const next = { ...values, category: e.target.value };
                    setValues(next);
                    pushParams(next);
                  }}
                  className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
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

              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Neighbourhood
                <select
                  value={values.locality}
                  onChange={(e) => {
                    const next = { ...values, locality: e.target.value };
                    setValues(next);
                    pushParams(next);
                  }}
                  className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <option value="">All neighbourhoods</option>
                  {localities.map((loc) => (
                    <option key={loc.id} value={loc.slug}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Price
                <select
                  value={values.price}
                  onChange={(e) => {
                    const next = { ...values, price: e.target.value };
                    setValues(next);
                    pushParams(next);
                  }}
                  className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <option value="all">Free &amp; Paid</option>
                  <option value="free">Free only</option>
                  <option value="paid">Paid only</option>
                </select>
              </label>

              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Max price (₹)
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={values.maxPrice}
                  onChange={(e) => setValues({ ...values, maxPrice: e.target.value })}
                  placeholder="e.g. 500"
                  className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                />
              </label>

              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Setting
                <select
                  value={values.setting}
                  onChange={(e) => {
                    const next = { ...values, setting: e.target.value };
                    setValues(next);
                    pushParams(next);
                  }}
                  className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <option value="all">Indoor &amp; Outdoor</option>
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                </select>
              </label>

              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Sort by
                <select
                  value={values.sort}
                  onChange={(e) => {
                    const next = { ...values, sort: e.target.value };
                    setValues(next);
                    pushParams(next);
                  }}
                  className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
                >
                  <option value="recommended">Recommended</option>
                  <option value="soonest">Soonest</option>
                  <option value="nearest">Nearest to selected area</option>
                  <option value="price_asc">Price: low to high</option>
                </select>
              </label>
            </div>

            {showCustomDate ? (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  From date
                  <input
                    type="date"
                    value={values.from}
                    onChange={(e) =>
                      setValues({ ...values, date: "custom", from: e.target.value })
                    }
                    className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  To date
                  <input
                    type="date"
                    value={values.to}
                    onChange={(e) =>
                      setValues({ ...values, date: "custom", to: e.target.value })
                    }
                    className="mt-1 block min-h-[38px] w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={values.availableOnly}
                    onChange={(e) => {
                      const next = { ...values, availableOnly: e.target.checked };
                      setValues(next);
                      pushParams(next);
                    }}
                    className="h-4 w-4 rounded-xs border-[var(--border-strong)] accent-[var(--brand-primary)]"
                  />
                  <span>Available spots only</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setShowCustomDate((prev) => !prev);
                    setValues({ ...values, date: "custom" });
                  }}
                  className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                >
                  {showCustomDate ? "Hide custom dates" : "Pick custom dates"}
                </button>
              </div>

              {hasAnyActive ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-coral)] hover:underline"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear all filters
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </form>
    </div>
  );
}
