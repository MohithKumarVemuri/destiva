import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AccountDeletionError,
  deactivateAndAnonymizeUser,
} from "@/server/modules/auth/account-deletion";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import {
  clearSessionCookie,
  getCurrentSession,
} from "@/server/modules/auth/session-cookies";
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

  try {
    const session = assertAuthenticated(await getCurrentSession());
    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `profile:deactivate:${session.user.userId}:${ip}`,
      5,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many deactivation attempts. Please wait." },
        { status: 429 },
      );
    }

    const db = await getDb();
    await ensureSeeded(db);

    const result = await deactivateAndAnonymizeUser(db, session.user.userId);
    await clearSessionCookie();

    if (isSupabaseAuthEnabled()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof AccountDeletionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    return handleApiError(error);
  }
}
