import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { upsertVenueFacility } from "@/server/modules/venues/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertHasRole(await getCurrentSession(), [
      "venue_manager",
      "admin",
    ]);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const db = await getDb();
    await ensureSeeded(db);

    const facility = await upsertVenueFacility(db, {
      actorUserId: session.user.userId,
      isAdmin: session.user.roles.includes("admin"),
      rawInput: body,
    });

    return NextResponse.json({ facility }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
