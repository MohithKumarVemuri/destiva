import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrganiserEventForm } from "@/components/organiser/event-form";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getOrganizerForUser } from "@/server/modules/organiser/service";
import {
  getActiveCategoryTree,
  getCitiesWithLocalities,
} from "@/server/modules/taxonomy/service";

async function NewEventContent() {
  await connection();
  const { user } = await requirePageRole(
    ["organiser", "admin"],
    "/organiser/events/new",
  );

  const db = await getDb();
  await ensureSeeded(db);

  const [organizer, categories, cities] = await Promise.all([
    getOrganizerForUser(db, user.userId),
    getActiveCategoryTree(db),
    getCitiesWithLocalities(db, false),
  ]);

  if (!organizer) {
    redirect("/organiser/onboarding");
  }

  const canPublishDirectly =
    organizer.verificationStatus === "verified" ||
    user.roles.includes("admin");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/organiser"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Organiser workspace
        </Link>
      </div>

      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Create event or activity
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Publishing as <span className="font-semibold">{organizer.name}</span>.
        </p>
      </div>

      <OrganiserEventForm
        mode="create"
        categories={categories}
        cities={cities}
        defaultCitySlug={organizer.citySlug ?? brandConfig.defaultCitySlug}
        canPublishDirectly={canPublishDirectly}
      />
    </div>
  );
}

export default function NewOrganiserEventPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <NewEventContent />
    </Suspense>
  );
}
