import { ArrowUpRight, BadgeCheck, Building2, Clock, MapPin } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionHeader } from "@/components/ui/section-header";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { listPublicVenues } from "@/server/modules/venues/service";

async function VenuesDirectoryContent() {
  await connection();
  const db = await getDb();
  await ensureSeeded(db);

  const [env, session] = [getServerEnv(), await getCurrentSession()];
  const { selectedCity } = await resolveActiveLocationContext(db, session);
  const citySlug = selectedCity?.slug ?? "vijayawada";
  const cityName = selectedCity?.name ?? "Vijayawada";
  const venues = await listPublicVenues(db, {
    citySlug,
    allowDemoContent: env.NODE_ENV !== "production" && env.ENABLE_DEMO_SEED,
  });

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow={`Sports Turfs & Studios · ${cityName}`}
        title="Book recurring facility slots"
        subtitle="Reserve floodlit cricket turfs, badminton courts, pickleball pitches, and studios by hour — separate from fixed-date event passes."
        actionHref="/explore"
        actionLabel="Browse events"
      />

      {venues.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {venues.map((v) => (
            <article
              key={v.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tech inline-flex items-center gap-1 rounded-full bg-[#E5EFE8] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#153D32]">
                    <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                    Verified venue
                  </span>
                  {v.isDemoContent ? (
                    <span className="font-mono-tech rounded-full bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-gold-ink)]">
                      Sample
                    </span>
                  ) : null}
                </div>

                <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                  {v.name}
                </h2>
                <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                  {v.description}
                </p>

                <div className="space-y-1 pt-1 text-xs text-[var(--text-secondary)]">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-coral)]" />
                    <span>
                      {v.localityName ? `${v.localityName} · ` : ""}
                      {v.address}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <span>
                      {v.operatingHours.open}–{v.operatingHours.close} IST ·{" "}
                      {v.facilities.filter((f) => f.isActive).length} bookable spaces
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {v.facilities
                    .filter((f) => f.isActive)
                    .map((f) => (
                      <span
                        key={f.id}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium"
                      >
                        {f.sportOrActivity} · ₹{f.pricePerSlotInr}
                      </span>
                    ))}
                </div>
              </div>

              <Link
                href={`/venues/${v.slug}`}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#101317] px-4 text-xs font-bold text-[var(--accent-lime)] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                View slot schedule
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-8 sm:p-10">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Venue onboarding · {cityName}
          </p>
          <h2 className="mt-2 font-display text-xl font-bold text-[var(--text-primary)]">
            No verified facility schedules live in {cityName} yet
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Turf, court, and studio slot schedules appear here once local venue operators complete onboarding and verification. Check back soon or host your own sessions.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/organiser/onboarding"
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#101317] px-4 text-xs font-semibold text-[#F5F2EB] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
            >
              Apply to list a venue or session
            </Link>
            <Link
              href="/explore"
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Browse experience categories
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VenuesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-72 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <VenuesDirectoryContent />
    </Suspense>
  );
}
