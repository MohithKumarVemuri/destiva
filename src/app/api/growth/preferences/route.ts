import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getUserNotificationPreferences,
  updateUserNotificationPreferences,
} from "@/server/modules/growth/retention-loyalty";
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

    const preferences = await getUserNotificationPreferences(
      db,
      session.user.userId,
    );
    return NextResponse.json({ preferences }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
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
      `growth:prefs:${session.user.userId}:${ip}`,
      30,
      10 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many preference updates. Please wait a moment." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const body = await request.json();
    const db = await getDb();
    await ensureSeeded(db);

    const preferences = await updateUserNotificationPreferences(
      db,
      session.user.userId,
      body,
    );

    return NextResponse.json({ preferences }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
