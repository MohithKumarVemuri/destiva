import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { handleApiError } from "@/server/modules/http/security";
import {
  formatIstDate,
  getFacilityDaySchedule,
  getPublicVenueBySlug,
  VenueError,
} from "@/server/modules/venues/service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  await connection();
  try {
    const { slug } = await context.params;
    const facilityId = request.nextUrl.searchParams.get("facilityId");
    const slotDate =
      request.nextUrl.searchParams.get("date") ?? formatIstDate(new Date());

    const db = await getDb();
    await ensureSeeded(db);

    const venue = await getPublicVenueBySlug(db, slug);
    if (!venue) {
      throw new VenueError("Venue not found.", 404);
    }

    const targetFacility = facilityId
      ? venue.facilities.find((f) => f.id === facilityId)
      : venue.facilities[0];

    if (!targetFacility) {
      return NextResponse.json({ slots: [] }, { status: 200 });
    }

    const session = await getCurrentSession();
    const includePrivateDetails = Boolean(
      session &&
        (session.user.roles.includes("admin") ||
          venue.ownerUserId === session.user.userId),
    );

    const slots = await getFacilityDaySchedule(db, {
      facilityId: targetFacility.id,
      slotDate,
      includePrivateDetails,
    });

    return NextResponse.json(
      { venueId: venue.id, facilityId: targetFacility.id, slotDate, slots },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
