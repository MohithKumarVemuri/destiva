import {
  ArrowRight,
  Compass,
  Globe2,
  MapPin,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { EditorialVisual } from "@/components/ui/editorial-visual";
import { SectionHeader } from "@/components/ui/section-header";
import { getEditorialVisualForSlug } from "@/config/editorial-media";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";
import { getCitiesWithLocalities } from "@/server/modules/taxonomy/service";

interface CityPageProps {
  params: Promise<{ slug: string }>;
}

async function CityContent({ params }: CityPageProps) {
  await connection();
  const { slug } = await params;
  const db = await getDb();
  await ensureSeeded(db);

  const [allCities, session] = await Promise.all([
    getCitiesWithLocalities(db, true),
    getCurrentSession(),
  ]);

  const city = allCities.find((item) => item.slug === slug);
  if (!city) {
    notFound();
  }

  const savedIds = await getSavedEventIdsForUser(db, session?.user.userId);
  const { events: allCityEvents } = city.isActive
    ? await searchPublishedEvents(
        db,
        { citySlug: city.slug, sort: "popular", limit: 100 },
        savedIds,
      )
    : { events: [] };

  const events = allCityEvents.slice(0, 6);
  const eventCountByLocality = new Map<string, number>();
  for (const ev of allCityEvents) {
    if (ev.localitySlug) {
      eventCountByLocality.set(
        ev.localitySlug,
        (eventCountByLocality.get(ev.localitySlug) ?? 0) + 1,
      );
    }
  }
  const cityVisual = getEditorialVisualForSlug(
    city.slug === "vijayawada" ? "hero" : "drives-outdoor",
  );

  return (
    <div className="space-y-8">
      {/* Multi-city Switcher Strip */}
      <nav
        aria-label="DESTIVA Cities"
        className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
      >
        <span className="font-mono-tech mr-1 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          <Globe2 className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
          City Directory
        </span>
        {allCities.map((c) => {
          const isCurrent = c.slug === city.slug;
          return (
            <Link
              key={c.id}
              href={`/cities/${c.slug}`}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                isCurrent
                  ? "bg-[#101317] text-[#F5F2EB]"
                  : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span>{c.name}</span>
              <span
                className={`font-mono-tech text-[9px] uppercase ${
                  c.isActive
                    ? isCurrent
                      ? "text-[var(--accent-lime)]"
                      : "text-[#153D32]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {c.isActive ? "Live" : "Next"}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Hero Header */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB] sm:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-mono-tech inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                  city.isActive
                    ? "border border-[var(--accent-lime)]/35 bg-[var(--accent-lime-soft)] text-[var(--accent-lime)]"
                    : "border border-[var(--border-dark-strong)] bg-[var(--surface-slate)] text-[#CBD3DA]"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {city.isActive
                  ? "Active Launch City"
                  : "Pre-Launch Expansion City"}
              </span>
              <span className="font-mono-tech text-[11px] text-[var(--text-on-dark-muted)]">
                {city.state}, {city.country} · {city.localities.length} configured
                neighbourhoods
              </span>
            </div>

            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {city.name}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#CBD3DA]">
              {city.isActive
                ? `${city.name} is DESTIVA's active launch city—onboarding local organisers, floodlit sports turfs, community clubs, and signature digital passes.`
                : `DESTIVA is preparing ${city.name} for launch. No live public inventory is open in ${city.name} yet—explore planned launch neighbourhoods below or apply early as a local organiser or venue host.`}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              {city.isActive ? (
                <Link
                  href="/explore"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
                >
                  <Compass className="h-4 w-4" />
                  Browse {city.name} Experiences
                </Link>
              ) : (
                <Link
                  href="/explore"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
                >
                  <Compass className="h-4 w-4" />
                  Explore Active Vijayawada Listings
                </Link>
              )}
              <Link
                href="/organiser/onboarding"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-dark-strong)] bg-[var(--surface-slate)] px-5 py-2 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-lime)]"
              >
                Host in {city.name}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-xl border border-[var(--border-dark-strong)]">
              <EditorialVisual
                asset={cityVisual}
                priority
                sizes="(min-width: 1024px) 440px, 100vw"
                scrim="subtle"
                className="aspect-[16/10] w-full"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.1em] text-[#F5F2EB]/90">
                  {city.name} · {city.isActive ? "Launch Corridor" : "Expansion"}
                </span>
                <span className="font-mono-tech rounded bg-[#101317]/80 px-2 py-0.5 text-[9px] uppercase tracking-[0.08em] text-[#CBD3DA]">
                  Concept Scene
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* City Localities Grid */}
      <section className="space-y-4">
        <SectionHeader
          eyebrow={city.isActive ? "Configured Neighbourhoods" : "Planned Neighbourhoods"}
          title={`${city.name} Localities`}
          subtitle={
            city.isActive
              ? "Explore mapped locality coordinates and filter marketplace listings per hub."
              : "Target corridors configured for upcoming organiser and venue supply onboarding."
          }
        />

        {city.localities.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6 text-sm text-[var(--text-secondary)]">
            Neighbourhood taxonomy for {city.name} is being finalised ahead of supply onboarding.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {city.localities.map((loc) => {
              const locEventCount = eventCountByLocality.get(loc.slug) ?? 0;
              const coordLabel =
                loc.latitude !== null && loc.longitude !== null
                  ? `${loc.latitude.toFixed(3)}° N, ${loc.longitude.toFixed(3)}° E`
                  : "Mapped hub";

              return city.isActive ? (
                <Link
                  key={loc.id}
                  href={`/explore?locality=${encodeURIComponent(loc.slug)}`}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4 transition-colors hover:border-[var(--surface-midnight)]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-muted)] text-[var(--brand-primary)]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        {loc.name}
                      </p>
                      <p className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {coordLabel} ·{" "}
                        {locEventCount > 0
                          ? `${locEventCount} published`
                          : "Onboarding"}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </Link>
              ) : (
                <div
                  key={loc.id}
                  className="flex items-center justify-between rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-muted)] text-[var(--text-muted)]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        {loc.name}
                      </p>
                      <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                        Expansion Queue · {coordLabel}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Inventory Section (ONLY for active launch cities) */}
      {city.isActive ? (
        <section className="space-y-4">
          <SectionHeader
            eyebrow="Published Inventory"
            title={`Popular in ${city.name}`}
            subtitle="Confirmed, real-time inventory currently accepting registrations and digital pass bookings."
          />
          {events.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <div className="space-y-1">
                <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                  Onboarding launch experiences in {city.name}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Zero published events are open right now. Confirmed local sessions appear here immediately once published by an onboarded host.
                </p>
              </div>
              <Link
                href="/organiser/onboarding"
                className="mt-4 inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg bg-[#101317] px-4 text-xs font-semibold text-[#F5F2EB] hover:bg-[var(--accent-coral)] hover:text-[#101317] sm:mt-0"
              >
                Host in {city.name}
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}

export default function CityPage({ params }: CityPageProps) {
  return (
    <Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <CityContent params={params} />
    </Suspense>
  );
}
