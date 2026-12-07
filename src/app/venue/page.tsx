import { connection } from "next/server";
import { Suspense } from "react";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { VenueCommandCentre } from "@/components/venue/venue-command-centre";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getCitiesWithLocalities } from "@/server/modules/taxonomy/service";
import {
  formatIstDate,
  getVenueAnalytics,
  listVenueReservationsForOwner,
  listVenuesForOwner,
} from "@/server/modules/venues/service";

async function VenueContent() {
  await connection();
  const { user } = await requirePageRole(["venue_manager", "admin"], "/venue");
  const db = await getDb();
  await ensureSeeded(db);

  const [venues, cities] = await Promise.all([
    listVenuesForOwner(db, user.userId),
    getCitiesWithLocalities(db),
  ]);

  const venueIds = venues.map((v) => v.id);
  const [reservations, analytics] = await Promise.all([
    listVenueReservationsForOwner(db, venueIds),
    getVenueAnalytics(db, venueIds),
  ]);

  return (
    <div className="space-y-6">
      <VenueCommandCentre
        venues={venues}
        reservations={reservations}
        analytics={analytics}
        cities={cities}
        todayIst={formatIstDate(new Date())}
      />

      <NotificationCenter
        audience="venue"
        tone="dark"
        title="Venue Slot & Verification Alerts"
        subtitle="Notifications for online slot bookings, cancellations, and verification updates."
      />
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
