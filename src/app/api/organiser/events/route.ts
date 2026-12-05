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
import {
  createOrganizerEvent,
  getOrganizerForUser,
  OrganiserError,
} from "@/server/modules/organiser/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertHasRole(await getCurrentSession(), [
      "organiser",
      "admin",
    ]);

    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `organiser:event:create:${session.user.userId}:${ip}`,
      30,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many create requests. Please wait a moment." },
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

    const organizer = await getOrganizerForUser(db, session.user.userId);
    if (!organizer) {
      throw new OrganiserError(
        "Complete organiser onboarding before creating events.",
        400,
      );
    }

    const created = await createOrganizerEvent(db, {
      actorUserId: session.user.userId,
      organizer,
      isAdmin: session.user.roles.includes("admin"),
      rawInput: body,
    });

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
