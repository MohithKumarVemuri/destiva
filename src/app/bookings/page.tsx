import { CalendarCheck, Compass } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { requirePageRole } from "@/server/modules/auth/page-guard";

async function BookingsContent() {
  await requirePageRole(undefined, "/bookings");

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
          Activity Ledger
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
          My bookings &amp; registrations
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Track confirmed slots, pending venue requests, past attendance, and
          cancellations.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center sm:p-10">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-secondary)] text-[var(--brand-primary)]">
          <CalendarCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
          No bookings or registrations yet
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
          Online event registrations and atomic sports turf slot reservations
          activate in the upcoming booking sprints.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/explore"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            Explore experiences
          </Link>
          <Link
            href="/saved"
            className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            View saved list
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <BookingsContent />
    </Suspense>
  );
}
