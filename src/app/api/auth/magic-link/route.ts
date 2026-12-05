import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerEnv } from "@/config/env";
import { getSafeNextPath, isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

const magicLinkSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(200),
  next: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  if (!isSupabaseAuthEnabled()) {
    return NextResponse.json(
      { error: "Magic link sign-in requires Supabase Auth to be configured." },
      { status: 400 },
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
    `auth:magic:${ip}:${emailHint}`,
    5,
    15 * 60 * 1000,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in link requests. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  try {
    const input = magicLinkSchema.parse(body);
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase Auth client is unavailable." },
        { status: 500 },
      );
    }

    const origin =
      request.headers.get("origin") || getServerEnv().NEXT_PUBLIC_APP_URL;
    const safeNext = getSafeNextPath(input.next, "/");
    const emailRedirectTo = new URL(
      `/auth/callback?next=${encodeURIComponent(safeNext)}`,
      origin,
    ).toString();

    const { error } = await supabase.auth.signInWithOtp({
      email: input.email.toLowerCase(),
      options: {
        emailRedirectTo,
      },
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to send sign-in link." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: "Check your email for a one-click sign-in link.",
      },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
