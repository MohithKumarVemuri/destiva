import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/server/modules/audit/service";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import {
  authenticateUser,
  AuthServiceError,
  loginInputSchema,
} from "@/server/modules/auth/service";
import { setSessionCookie } from "@/server/modules/auth/session-cookies";
import { syncAndLoadSupabaseSession } from "@/server/modules/auth/supabase-sync";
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

    if (isSupabaseAuthEnabled()) {
      const input = loginInputSchema.parse(body);
      const supabase = await createSupabaseServerClient();
      if (!supabase) {
        throw new AuthServiceError("Supabase Auth client is unavailable.", 500);
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: input.email.toLowerCase(),
        password: input.password,
      });

      if (error || !data.user) {
        const message =
          error?.code === "email_not_confirmed"
            ? "Please confirm your email address before signing in."
            : "Invalid email or password.";
        throw new AuthServiceError(message, 401);
      }

      const synced = await syncAndLoadSupabaseSession(db, data.user);
      if (!synced) {
        await supabase.auth.signOut();
        throw new AuthServiceError("This account is inactive or unavailable.", 403);
      }

      await recordAuditLog(db, {
        actorUserId: synced.user.userId,
        action: "auth.login",
        targetType: "user",
        targetId: synced.user.userId,
      });

      return NextResponse.json({ user: synced.user }, { status: 200 });
    }

    const userAgent = request.headers.get("user-agent");
    const result = await authenticateUser(db, body as never, userAgent);
    await setSessionCookie(result.rawToken, result.expiresAt);

    return NextResponse.json({ user: result.user }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
