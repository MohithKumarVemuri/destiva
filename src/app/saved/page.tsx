import { ArrowRight, Bookmark } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getSavedEventsForUser } from "@/server/modules/saved/service";

async function SavedContent() {
  await connection();
  const { user } = await requirePageRole(undefined, "/saved");
  const db = await getDb();
  await ensureSeeded(db);

  const savedEvents = await getSavedEventsForUser(db, user.userId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
            Personal Shortlist
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Saved experiences
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Experiences and sports sessions bookmarked to your DESTIVA account.
          </p>
        </div>
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 self-start text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] hover:text-[var(--accent-coral)] sm:self-auto"
        >
          <span>Discover more</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {savedEvents.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {savedEvents.map((event) => (
            <EventCard key={event.id} event={event} variant="grid" />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--bg-secondary)] text-[var(--brand-primary)]">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            Nothing saved yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Tap the bookmark icon on any experience or sports turf session to
            keep track of it here.
          </p>
          <Link
            href="/explore"
            className="mt-5 inline-flex min-h-[40px] items-center rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
          >
            Explore experiences
          </Link>
        </div>
      )}
    </div>
  );
}

export default function SavedPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <SavedContent />
    </Suspense>
  );
}
