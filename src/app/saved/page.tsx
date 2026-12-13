import { ArrowRight, Bookmark } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventCard } from "@/components/events/event-card";
import { Reveal, StaggerGrid, StaggerItem } from "@/components/motion/primitives";
import { SectionHeader } from "@/components/ui/section-header";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getSavedEventsForUser } from "@/server/modules/saved/service";

async function SavedContent() {
  await connection();
  const { user } = await requirePageRole(undefined, "/saved");
  const db = await getDb();
  await ensureSeeded(db);

  const savedEvents = await getSavedEventsForUser(db, user.userId);

  return (
    <div className="space-y-8">
      <Reveal>
        <SectionHeader
          as="h1"
          eyebrow="Personal Shortlist"
          title="Saved experiences"
          subtitle="Experiences and sports sessions bookmarked to your DESTIVA account."
          actionLabel="Discover more"
          actionHref="/explore"
        />
      </Reveal>

      {savedEvents.length > 0 ? (
        <StaggerGrid className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {savedEvents.map((event) => (
            <StaggerItem key={event.id}>
              <EventCard event={event} variant="grid" tone="light" />
            </StaggerItem>
          ))}
        </StaggerGrid>
      ) : (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-paper)] p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#101317] text-[var(--accent-lime)]">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
            Nothing saved yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Tap the bookmark icon on any experience or sports turf session to
            keep track of it here.
          </p>
          <Link
            href="/explore"
            className="mt-6 inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
          >
            <span>Explore experiences</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
        <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <SavedContent />
    </Suspense>
  );
}
