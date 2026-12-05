import { Building2 } from "lucide-react";
import { Suspense } from "react";
import { requirePageRole } from "@/server/modules/auth/page-guard";

async function VenueContent() {
  const { user } = await requirePageRole(["venue_manager", "admin"], "/venue");

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--bg-secondary)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--brand-primary)]">
          <Building2 className="h-3.5 w-3.5" />
          Venue &amp; Sports Workspace
        </span>
        <h1 className="mt-2 font-display text-2xl font-bold text-[var(--text-primary)]">
          Welcome, {user.displayName}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Server-verified venue manager access. Facility setup, operating hours,
          slot inventory, and external booking blocks roll out in the venue
          booking sprint.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            title: "Facilities & slot pricing",
            detail:
              "Configure cricket turfs, badminton & pickleball courts, durations, and peak rules.",
          },
          {
            title: "Atomic double-booking guard",
            detail:
              "PostgreSQL exclusion constraints prevent overlapping confirmed slots on the same facility.",
          },
          {
            title: "Walk-in & external blocks",
            detail:
              "Record external reservations or mark availability honestly as Request to book.",
          },
        ].map((card) => (
          <div
            key={card.title}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
          >
            <h2 className="font-heading text-sm font-bold text-[var(--text-primary)]">
              {card.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {card.detail}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function VenuePage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <VenueContent />
    </Suspense>
  );
}
