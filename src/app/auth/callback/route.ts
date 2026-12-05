import type { EmailOtpType } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getSafeNextPath } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/server/modules/audit/service";
import { syncAndLoadSupabaseSession } from "@/server/modules/auth/supabase-sync";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function buildRedirectUrl(request: NextRequest, pathAndQuery: string): URL {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const requestUrl = new URL(request.url);

  if (!isLocalEnv && forwardedHost) {
    return new URL(pathAndQuery, `https://${forwardedHost}`);
  }

  return new URL(pathAndQuery, requestUrl.origin);
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const typeParam = requestUrl.searchParams.get("type");
  const nextPath = getSafeNextPath(requestUrl.searchParams.get("next"), "/");

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(
      buildRedirectUrl(request, "/auth/login?error=supabase_not_configured"),
    );
  }

  let authError: Error | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    authError = error;
  } else if (
    tokenHash &&
    typeParam &&
    ALLOWED_OTP_TYPES.has(typeParam as EmailOtpType)
  ) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    });
    authError = error;
  } else {
    return NextResponse.redirect(
      buildRedirectUrl(request, "/auth/login?error=auth_callback_failed"),
    );
  }

  if (authError) {
    return NextResponse.redirect(
      buildRedirectUrl(request, "/auth/login?error=auth_callback_failed"),
    );
  }

  const {
    data: { user: supabaseUser },
  } = await supabase.auth.getUser();

  if (!supabaseUser) {
    return NextResponse.redirect(
      buildRedirectUrl(request, "/auth/login?error=auth_callback_failed"),
    );
  }

  const db = await getDb();
  await ensureSeeded(db);
  const synced = await syncAndLoadSupabaseSession(db, supabaseUser);

  if (!synced) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      buildRedirectUrl(request, "/auth/login?error=account_inactive"),
    );
  }

  await recordAuditLog(db, {
    actorUserId: synced.user.userId,
    action: "auth.callback",
    targetType: "user",
    targetId: synced.user.userId,
  });

  return NextResponse.redirect(buildRedirectUrl(request, nextPath));
}
