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
import { SectionHeader } from "@/components/ui/section-header";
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
  const { events } = city.isActive
    ? await searchPublishedEvents(
        db,
        { citySlug: city.slug, sort: "popular", limit: 6 },
        savedIds,
      )
    : { events: [] };

  return (
    <div className="space-y-8">
      {/* Multi-city Switcher Strip */}
      <nav
        aria-label="DESTIVA Cities"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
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
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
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
      <section className="rounded-3xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB] sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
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
            ? `${city.name} is DESTIVA's live city hub with verified organisers, turfs, sports venues, weekend community runs, workshops, and signature digital passes.`
            : `DESTIVA is preparing ${city.name} for launch. No live public inventory is open in ${city.name} yet—explore planned launch neighbourhoods below or apply early as a local organiser or venue host.`}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {city.isActive ? (
            <Link
              href="/explore"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
            >
              <Compass className="h-4 w-4" />
              Browse {city.name} Experiences
            </Link>
          ) : (
            <Link
              href="/explore"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
            >
              <Compass className="h-4 w-4" />
              Explore Active Vijayawada Listings
            </Link>
          )}
          <Link
            href="/profile"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--border-dark-strong)] bg-[var(--surface-slate)] px-5 py-2 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-lime)]"
          >
            Host in {city.name}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* City Localities Grid */}
      <section className="space-y-4">
        <SectionHeader
          eyebrow={city.isActive ? "Live Neighbourhoods" : "Planned Neighbourhoods"}
          title={`${city.name} Localities`}
          subtitle={
            city.isActive
              ? "Jump straight into neighbourhood discovery across active localities."
              : "Target corridors configured for upcoming organiser and venue supply onboarding."
          }
        />

        {city.localities.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6 text-sm text-[var(--text-secondary)]">
            Neighbourhood taxonomy for {city.name} is being finalised ahead of supply onboarding.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {city.localities.map((loc) =>
              city.isActive ? (
                <Link
                  key={loc.id}
                  href={`/explore?locality=${encodeURIComponent(loc.slug)}`}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4 transition-colors hover:border-[var(--surface-midnight)]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--brand-primary)]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        {loc.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Active · Filter experiences
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[var(--text-muted)]" />
                </Link>
              ) : (
                <div
                  key={loc.id}
                  className="flex items-center justify-between rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-muted)] text-[var(--text-muted)]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        {loc.name}
                      </p>
                      <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                        Expansion Queue
                      </p>
                    </div>
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </section>

      {/* Active Inventory Section (ONLY for active launch cities) */}
      {city.isActive ? (
        <section className="space-y-4">
          <SectionHeader
            eyebrow="Live Experiences"
            title={`Popular in ${city.name}`}
            subtitle="Confirmed, real-time inventory currently accepting registrations and digital pass bookings."
          />
          {events.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 text-sm text-[var(--text-secondary)]">
              No active listings found right now.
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
