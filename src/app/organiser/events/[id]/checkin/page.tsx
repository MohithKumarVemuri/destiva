import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckInScanner } from "@/components/organiser/checkin-scanner";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import {
  BookingError,
  getOrganizerEventCheckInDashboard,
} from "@/server/modules/bookings/service";
import { getOrganizerForUser } from "@/server/modules/organiser/service";

async function CheckInPageContent({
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

  const organizer = await getOrganizerForUser(db, user.userId);
  let dashboard = null;
  let accessError: string | null = null;

  try {
    dashboard = await getOrganizerEventCheckInDashboard(db, {
      eventId: id,
      organizerId: organizer?.id ?? null,
      isAdmin: user.roles.includes("admin"),
    });
  } catch (err) {
    accessError =
      err instanceof BookingError
        ? err.message
        : "Unable to load check-in console for this listing.";
  }

  if (dashboard) {
    return <CheckInScanner eventId={id} initialDashboard={dashboard} />;
  }

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-8 text-center text-[var(--status-danger-fg)]">
      <ShieldAlert className="mx-auto h-8 w-8" aria-hidden="true" />
      <h1 className="mt-3 font-display text-xl font-bold">
        Check-in access unavailable
      </h1>
      <p className="mt-1.5 text-sm">{accessError}</p>
      <Link
        href="/organiser"
        className="mt-5 inline-flex min-h-[40px] items-center rounded-full bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB]"
      >
        Back to Organiser Dashboard
      </Link>
    </div>
  );
}

export default function OrganiserCheckInPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <CheckInPageContent params={params} />
    </Suspense>
  );
}
