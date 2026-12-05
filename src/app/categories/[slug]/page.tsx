import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { CategoryIconTile } from "@/components/ui/category-badge";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import {
  getActiveCategoryTree,
  type CategoryNode,
} from "@/server/modules/taxonomy/service";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ locality?: string; price?: string; date?: string }>;
}

function findCategoryBySlug(
  tree: CategoryNode[],
  slug: string,
): {
  category: Omit<CategoryNode, "subcategories">;
  parent: CategoryNode | null;
  subcategories: Omit<CategoryNode, "subcategories">[];
} | null {
  for (const parent of tree) {
    if (parent.slug === slug) {
      return {
        category: parent,
        parent: null,
        subcategories: parent.subcategories,
      };
    }
    const sub = parent.subcategories.find((s) => s.slug === slug);
    if (sub) {
      return {
        category: sub,
        parent,
        subcategories: parent.subcategories,
      };
    }
  }
  return null;
}

async function CategoryContent({
  params,
  searchParams,
}: CategoryPageProps) {
  await connection();
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  const db = await getDb();
  await ensureSeeded(db);

  const [session, categoryTree] = await Promise.all([
    getCurrentSession(),
    getActiveCategoryTree(db),
  ]);

  const resolved = findCategoryBySlug(categoryTree, slug);
  if (!resolved) {
    notFound();
  }

  const [{ selectedCity, selectedLocality }, savedIds] = await Promise.all([
    resolveActiveLocationContext(db, session),
    getSavedEventIdsForUser(db, session?.user.userId),
  ]);

  const activeLocality = query.locality ?? selectedLocality?.slug ?? null;
  const priceMode =
    query.price === "free" || query.price === "paid" ? query.price : "all";
  const datePreset =
    query.date === "today" || query.date === "tomorrow" || query.date === "weekend"
      ? query.date
      : null;

  const { events, total } = await searchPublishedEvents(
    db,
    {
      citySlug: selectedCity?.slug ?? brandConfig.defaultCitySlug,
      localitySlug: activeLocality,
      categorySlug: resolved.category.slug,
      priceMode,
      datePreset,
      sort: "recommended",
    },
    savedIds,
  );

  const isSports =
    resolved.category.slug === "sports" || resolved.parent?.slug === "sports";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Discover
          </Link>
          {resolved.parent ? (
            <>
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                /
              </span>
              <Link
                href={`/categories/${resolved.parent.slug}`}
                className="hover:text-[var(--text-primary)]"
              >
                {resolved.parent.name}
              </Link>
            </>
          ) : null}
          <span aria-hidden="true" className="text-[var(--border-strong)]">
            /
          </span>
          <span className="font-semibold text-[var(--text-primary)]">
            {resolved.category.name}
          </span>
        </div>

        <Link
          href={`/explore?category=${encodeURIComponent(resolved.category.slug)}`}
          className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
        >
          Open marketplace filters
        </Link>
      </div>

      {/* Category Editorial Header */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <CategoryIconTile
              iconName={resolved.category.iconName}
              accentToken={resolved.category.accentToken}
            />
            <div>
              <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-coral)]">
                Category Guide
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-bold text-[var(--text-primary)]">
                {resolved.category.name} in {selectedCity?.name ?? "Vijayawada"}
              </h1>
              {resolved.category.description ? (
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {resolved.category.description}
                </p>
              ) : null}
              {isSports ? (
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  Note: &ldquo;Turf&rdquo; refers to box cricket turf by default
                  unless a session specifies football or pickleball.
                </p>
              ) : null}
            </div>
          </div>

          <span className="self-start rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--brand-primary)]">
            {total} {total === 1 ? "experience" : "experiences"}
          </span>
        </div>

        {/* Subcategory Strip */}
        {resolved.subcategories.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
            <Link
              href={`/categories/${resolved.parent?.slug ?? resolved.category.slug}`}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                !resolved.parent
                  ? "bg-[var(--brand-primary)] text-[var(--text-inverse)]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              All {resolved.parent?.name ?? resolved.category.name}
            </Link>
            {resolved.subcategories.map((sub) => {
              const active = sub.slug === resolved.category.slug;
              return (
                <Link
                  key={sub.id}
                  href={`/categories/${sub.slug}`}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--brand-primary)] font-semibold text-[var(--text-inverse)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {sub.name}
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Listings */}
      {events.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} variant="grid" />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-secondary)] text-[var(--brand-primary)]">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            No listings in {resolved.category.name}
            {selectedLocality ? ` around ${selectedLocality.name}` : ""}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Try viewing all neighbourhoods in {selectedCity?.name ?? "Vijayawada"}{" "}
            or exploring other categories.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {activeLocality ? (
              <Link
                href={`/categories/${resolved.category.slug}?locality=`}
                className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                Show all of {selectedCity?.name ?? "Vijayawada"}
              </Link>
            ) : null}
            <Link
              href="/explore"
              className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
            >
              Explore all categories
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CategoryPage(props: CategoryPageProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-40 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-xl bg-[var(--bg-muted)]"
              />
            ))}
          </div>
        </div>
      }
    >
      <CategoryContent {...props} />
    </Suspense>
  );
}
