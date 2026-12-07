import { NextRequest, NextResponse } from "next/server";
import { brandConfig } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getSafeNextPath, isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/server/modules/audit/service";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import { attributeReferralOnSignup } from "@/server/modules/growth/referrals";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import {
  AuthServiceError,
  registerInputSchema,
  registerUser,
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

    if (isSupabaseAuthEnabled()) {
      const input = registerInputSchema.parse(body);
      const normalizedEmail = input.email.toLowerCase();
      const targetCitySlug = input.citySlug || brandConfig.defaultCitySlug;

      const rawNext =
        typeof body === "object" &&
        body !== null &&
        "next" in body &&
        typeof (body as { next?: unknown }).next === "string"
          ? (body as { next: string }).next
          : "/";
      const safeNext = getSafeNextPath(rawNext, "/");

      const supabase = await createSupabaseServerClient();
      if (!supabase) {
        throw new AuthServiceError("Supabase Auth client is unavailable.", 500);
      }

      const origin =
        request.headers.get("origin") || getServerEnv().NEXT_PUBLIC_APP_URL;
      const emailRedirectTo = new URL(
        `/auth/callback?next=${encodeURIComponent(safeNext)}`,
        origin,
      ).toString();

      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: input.password,
        options: {
          emailRedirectTo,
          data: {
            display_name: input.displayName,
            city_slug: targetCitySlug,
            locality_slug: input.localitySlug ?? null,
          },
        },
      });

      if (error) {
        const status = error.code === "user_already_exists" ? 409 : 400;
        throw new AuthServiceError(
          error.message || "Unable to create account.",
          status,
        );
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        throw new AuthServiceError(
          "An account with this email already exists.",
          409,
        );
      }

      if (data.session && data.user) {
        const synced = await syncAndLoadSupabaseSession(db, data.user);
        if (!synced) {
          throw new AuthServiceError("Failed to initialize user session.", 500);
        }

        await recordAuditLog(db, {
          actorUserId: synced.user.userId,
          action: "auth.register",
          targetType: "user",
          targetId: synced.user.userId,
          metadata: { citySlug: targetCitySlug },
        });

        await trackGrowthEvent(db, {
          eventName: "auth_registered",
          userId: synced.user.userId,
          citySlug: targetCitySlug,
          entityType: "user",
          entityId: synced.user.userId,
        });

        if (input.referralCode && input.referralCode.trim().length > 0) {
          await attributeReferralOnSignup(db, {
            newUserId: synced.user.userId,
            referralCode: input.referralCode,
            citySlug: targetCitySlug,
          });
        }

        return NextResponse.json(
          { user: synced.user, requiresEmailVerification: false },
          { status: 201 },
        );
      }

      return NextResponse.json(
        {
          user: null,
          requiresEmailVerification: true,
          message:
            "Check your email for a confirmation link to activate your account.",
        },
        { status: 201 },
      );
    }

    const userAgent = request.headers.get("user-agent");
    const result = await registerUser(db, body as never, userAgent);
    await setSessionCookie(result.rawToken, result.expiresAt);

    return NextResponse.json(
      { user: result.user, requiresEmailVerification: false },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
