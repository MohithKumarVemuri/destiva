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
import { initiateBookingRefund } from "@/server/modules/payments/refunds";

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
      `refunds:initiate:${session.user.userId}:${ip}`,
      15,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many refund requests. Please wait a moment." },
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

    const refund = await initiateBookingRefund(db, {
      actorUserId: session.user.userId,
      isAdmin: session.user.roles.includes("admin"),
      rawInput: body,
    });

    return NextResponse.json({ refund }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
