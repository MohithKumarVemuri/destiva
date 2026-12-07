import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { cancelVenueReservation } from "@/server/modules/venues/service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertAuthenticated(await getCurrentSession());
    const { id } = await context.params;

    let reason: string | null = null;
    try {
      const txt = await request.text();
      if (txt.trim()) {
        const parsed = JSON.parse(txt) as { reason?: string };
        reason = typeof parsed.reason === "string" ? parsed.reason : null;
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const db = await getDb();
    await ensureSeeded(db);

    const result = await cancelVenueReservation(db, {
      actorUserId: session.user.userId,
      isAdmin: session.user.roles.includes("admin"),
      reservationId: id,
      reason,
    });

    return NextResponse.json({ reservation: result }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
