import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrganiserEventForm } from "@/components/organiser/event-form";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import {
  getOrganizerEventForEdit,
  getOrganizerForUser,
  OrganiserError,
} from "@/server/modules/organiser/service";
import {
  getActiveCategoryTree,
  getCitiesWithLocalities,
} from "@/server/modules/taxonomy/service";

async function EditEventContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, { user }] = await Promise.all([
    params,
    requirePageRole(["organiser", "admin"], "/organiser"),
  ]);

  const db = await getDb();
  await ensureSeeded(db);

  const isAdmin = user.roles.includes("admin");
  const organizer = await getOrganizerForUser(db, user.userId);
  if (!organizer && !isAdmin) {
    redirect("/organiser/onboarding");
  }

  let editable;
  try {
    editable = await getOrganizerEventForEdit(db, {
      eventId: id,
      organizerId: organizer?.id ?? null,
      isAdmin,
    });
  } catch (err) {
    if (err instanceof OrganiserError && err.statusCode === 403) {
      redirect("/unauthorized");
    }
    throw err;
  }

  if (!editable) {
    notFound();
  }

  const [categories, cities] = await Promise.all([
    getActiveCategoryTree(db),
    getCitiesWithLocalities(db, false),
  ]);

  const canPublishDirectly =
    organizer?.verificationStatus === "verified" || isAdmin;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        href="/organiser"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Organiser workspace
      </Link>

      <div>
        <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
          Edit listing
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Current status:{" "}
          <span className="font-semibold capitalize">
            {editable.status.replace("_", " ")}
          </span>
        </p>
      </div>

      <OrganiserEventForm
        mode="edit"
        initialEvent={editable}
        categories={categories}
        cities={cities}
        defaultCitySlug={organizer?.citySlug ?? brandConfig.defaultCitySlug}
        canPublishDirectly={canPublishDirectly}
      />
    </div>
  );
}

export default function EditOrganiserEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <EditEventContent params={params} />
    </Suspense>
  );
}
