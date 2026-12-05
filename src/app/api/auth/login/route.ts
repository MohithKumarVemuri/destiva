import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { authenticateUser } from "@/server/modules/auth/service";
import { setSessionCookie } from "@/server/modules/auth/session-cookies";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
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

  const ip = getClientIp(request);
  const emailHint =
    typeof body === "object" &&
    body !== null &&
    "email" in body &&
    typeof (body as { email?: unknown }).email === "string"
      ? (body as { email: string }).email.trim().toLowerCase()
      : "unknown";

  const rate = checkRateLimit(
    `auth:login:${ip}:${emailHint}`,
    10,
    15 * 60 * 1000,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  try {
    const db = await getDb();
    await ensureSeeded(db);

    const userAgent = request.headers.get("user-agent");
    const result = await authenticateUser(db, body as never, userAgent);
    await setSessionCookie(result.rawToken, result.expiresAt);

    return NextResponse.json({ user: result.user }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
