import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { upsertVenueProfile } from "@/server/modules/venues/service";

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
    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `venue:profile:${session.user.userId}:${ip}`,
      20,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many profile updates. Please wait a moment." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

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

    const venue = await upsertVenueProfile(db, {
      actorUserId: session.user.userId,
      isAdmin: session.user.roles.includes("admin"),
      rawInput: body,
    });

    return NextResponse.json({ venue }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
