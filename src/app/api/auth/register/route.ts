import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { registerUser } from "@/server/modules/auth/service";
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

  const ip = getClientIp(request);
  const rate = checkRateLimit(`auth:register:${ip}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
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

  try {
    const db = await getDb();
    await ensureSeeded(db);

    const userAgent = request.headers.get("user-agent");
    const result = await registerUser(db, body as never, userAgent);
    await setSessionCookie(result.rawToken, result.expiresAt);

    return NextResponse.json({ user: result.user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
