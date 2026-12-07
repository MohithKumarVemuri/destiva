import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getOrganizerEventCheckInDashboard,
  verifyAndCheckInTicket,
} from "@/server/modules/bookings/service";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { getOrganizerForUser } from "@/server/modules/organiser/service";
import { logServerEvent } from "@/server/modules/observability/logger";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  try {
    const session = assertHasRole(await getCurrentSession(), [
      "organiser",
      "admin",
    ]);
    const { id } = await context.params;
    const query = request.nextUrl.searchParams.get("q") ?? undefined;

    const db = await getDb();
    await ensureSeeded(db);

    const organizer = await getOrganizerForUser(db, session.user.userId);
    const dashboard = await getOrganizerEventCheckInDashboard(db, {
      eventId: id,
      organizerId: organizer?.id ?? null,
      isAdmin: session.user.roles.includes("admin"),
      query,
    });

    return NextResponse.json(dashboard, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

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
      `organiser:checkin:${session.user.userId}:${ip}`,
      180,
      5 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many scan attempts. Please pause for a moment." },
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
    const result = await verifyAndCheckInTicket(db, {
      actorUserId: session.user.userId,
      organizerId: organizer?.id ?? null,
      isAdmin: session.user.roles.includes("admin"),
      eventId: id,
      rawInput: body,
    });

    if (!result.ok) {
      logServerEvent("warn", "checkin.verification_rejected", {
        eventId: id,
        actorUserId: session.user.userId,
        outcome: result.outcome,
      });
    }

    return NextResponse.json(result, { status: result.httpStatus });
  } catch (error) {
    return handleApiError(error);
  }
}
