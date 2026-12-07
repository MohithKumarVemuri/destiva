import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  createBooking,
  listBookingsForUser,
} from "@/server/modules/bookings/service";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

export async function GET() {
  await connection();
  try {
    const session = assertAuthenticated(await getCurrentSession());
    const db = await getDb();
    await ensureSeeded(db);

    const bookings = await listBookingsForUser(db, session.user.userId);
    return NextResponse.json({ bookings }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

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
      `bookings:create:${session.user.userId}:${ip}`,
      20,
      10 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many booking attempts. Please wait a moment." },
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

    const booking = await createBooking(db, {
      userId: session.user.userId,
      rawInput: body,
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
