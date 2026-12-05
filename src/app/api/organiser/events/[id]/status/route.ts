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
  getOrganizerForUser,
  transitionOrganizerEventStatus,
} from "@/server/modules/organiser/service";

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
    const session = assertHasRole(await getCurrentSession(), [
      "organiser",
      "admin",
    ]);
    const { id } = await context.params;

    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `organiser:event:status:${session.user.userId}:${ip}`,
      40,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many status updates. Please wait a moment." },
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
    const result = await transitionOrganizerEventStatus(db, {
      actorUserId: session.user.userId,
      organizerId: organizer?.id ?? null,
      isVerifiedOrganizer: organizer?.verificationStatus === "verified",
      isAdmin: session.user.roles.includes("admin"),
      eventId: id,
      rawInput: body,
    });

    return NextResponse.json({ event: result }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
