import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { upsertOrganizerProfile } from "@/server/modules/organiser/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertAuthenticated(await getCurrentSession());
    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `organiser:onboarding:${session.user.userId}:${ip}`,
      15,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait a few minutes." },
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

    const organizer = await upsertOrganizerProfile(
      db,
      session.user.userId,
      body as never,
    );

    return NextResponse.json({ organizer }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
