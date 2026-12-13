import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { StaggerGrid, StaggerItem } from "@/components/motion/primitives";
import { CategoryIconTile } from "@/components/ui/category-badge";
import { EditorialVisual } from "@/components/ui/editorial-visual";
import { brandConfig } from "@/config/brand";
import { getEditorialVisualForSlug } from "@/config/editorial-media";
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
    query.date === "today" ||
    query.date === "tomorrow" ||
    query.date === "weekend"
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
  const categoryVisual = getEditorialVisualForSlug(
    resolved.parent?.slug ?? resolved.category.slug,
  );

  return (
    <div className="w-full">
      {/* Midnight Category Editorial Header */}
      <section className="spatial-grid-bg border-b border-[var(--border-dark)] bg-[#101317] py-10 text-[#F5F2EB]">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--text-on-dark-muted)]">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[var(--accent-lime)] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Discover
              </Link>
              {resolved.parent ? (
                <>
                  <span aria-hidden="true" className="opacity-40">
                    /
                  </span>
                  <Link
                    href={`/categories/${resolved.parent.slug}`}
                    className="inline-flex min-h-[36px] items-center hover:text-[#F5F2EB]"
                  >
                    {resolved.parent.name}
                  </Link>
                </>
              ) : null}
              <span aria-hidden="true" className="opacity-40">
                /
              </span>
              <span className="font-semibold text-[#F5F2EB]">
                {resolved.category.name}
              </span>
            </div>

            <Link
              href={`/explore?category=${encodeURIComponent(resolved.category.slug)}`}
              className="font-mono-tech inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-dark-strong)] bg-[#202A32] px-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#F5F2EB] transition-colors hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
            >
              Open marketplace filters
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex items-start gap-4">
                <CategoryIconTile
                  iconName={resolved.category.iconName}
                  accentToken={resolved.category.accentToken}
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
                      Category Guide
                    </p>
                    <span className="font-mono-tech rounded-md border border-[var(--accent-lime)]/30 bg-[var(--accent-lime-soft)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--accent-lime)]">
                      {total} {total === 1 ? "experience" : "experiences"}
                    </span>
                  </div>
                  <h1 className="mt-1 font-display text-2xl font-extrabold text-[#F5F2EB] sm:text-3xl">
                    {resolved.category.name} in {selectedCity?.name ?? "Vijayawada"}
                  </h1>
                  {resolved.category.description ? (
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-on-dark-muted)]">
                      {resolved.category.description}
                    </p>
                  ) : null}
                  {isSports ? (
                    <p className="mt-2 text-xs text-[var(--text-on-dark-muted)]/85">
                      Note: &ldquo;Turf&rdquo; refers to box cricket turf by
                      default unless a session specifies football or pickleball.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative overflow-hidden rounded-xl border border-[var(--border-dark-strong)]">
                <EditorialVisual
                  asset={categoryVisual}
                  priority
                  sizes="(min-width: 1024px) 440px, 100vw"
                  scrim="subtle"
                  className="aspect-[16/9] w-full"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.1em] text-[#F5F2EB]/90">
                    {categoryVisual.eyebrow}
                  </span>
                  <span className="font-mono-tech rounded bg-[#101317]/80 px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] text-[#CBD3DA]">
                    Concept Scene
                  </span>
                </div>
              </div>
            </div>
          </div>

          {resolved.subcategories.length > 0 ? (
            <div className="flex flex-wrap gap-2 border-t border-[var(--border-dark)] pt-4">
              <Link
                href={`/categories/${resolved.parent?.slug ?? resolved.category.slug}`}
                className={`inline-flex min-h-[36px] items-center rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                  !resolved.parent
                    ? "bg-[var(--accent-lime)] text-[#101317]"
                    : "border border-[var(--border-dark)] bg-[#202A32] text-[#CBD3DA] hover:text-[#F5F2EB]"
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
                    className={`inline-flex min-h-[36px] items-center rounded-lg px-3.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-[var(--accent-coral)] font-semibold text-[#101317]"
                        : "border border-[var(--border-dark)] bg-[#202A32] text-[#CBD3DA] hover:text-[#F5F2EB]"
                    }`}
                  >
                    {sub.name}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      {/* Listings */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {events.length > 0 ? (
          <StaggerGrid className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <StaggerItem key={event.id}>
                <EventCard event={event} variant="grid" tone="light" />
              </StaggerItem>
            ))}
          </StaggerGrid>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-8 sm:p-10">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#101317] text-[var(--accent-lime)]">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  No published {resolved.category.name} sessions
                  {selectedLocality ? ` in ${selectedLocality.name}` : ""} yet
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  Sessions in {resolved.category.name} go live as verified local organisers publish their schedules across {selectedCity?.name ?? "Vijayawada"}. Interested in hosting in this category?
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {activeLocality ? (
                  <Link
                    href={`/categories/${resolved.category.slug}?locality=`}
                    className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
                  >
                    Show all of {selectedCity?.name ?? "Vijayawada"}
                  </Link>
                ) : null}
                <Link
                  href="/organiser/onboarding"
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)]"
                >
                  Host {resolved.category.name}
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex min-h-[42px] items-center rounded-lg bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                >
                  Explore all categories
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CategoryPage(props: CategoryPageProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 bg-[#101317] p-8">
          <div className="mx-auto h-40 max-w-7xl animate-pulse rounded-2xl bg-[#202A32]" />
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl bg-[#202A32]"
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
