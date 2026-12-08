import { unstable_rethrow } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { AdminUserError } from "@/server/modules/admin/users";
import { AuthorizationError } from "@/server/modules/auth/rbac";
import { AuthServiceError } from "@/server/modules/auth/service";
import { BookingError } from "@/server/modules/bookings/service";
import { ModerationError } from "@/server/modules/moderation/service";
import { OrganiserError } from "@/server/modules/organiser/service";
import { ReferralError } from "@/server/modules/growth/referrals";
import { SocialGroupError } from "@/server/modules/growth/social-groups";
import { PaymentError } from "@/server/modules/payments/gateway";
import { LocationPreferenceError } from "@/server/modules/preferences/location";
import { SavedItemError } from "@/server/modules/saved/service";
import { UploadValidationError } from "@/server/modules/storage/local";
import { logServerEvent } from "@/server/modules/observability/logger";
import { VenueError } from "@/server/modules/venues/service";
import { ZodError } from "zod";

/**
 * Verifies same-origin request headers on state-changing API mutations (CSRF defense).
 */
export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser curl/API clients without Origin are allowed when cookie auth isn't relying on cross-site browser submission,
    // or we check Sec-Fetch-Site if present.
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
      return false;
    }
    return true;
  }

  const host = request.headers.get("host");
  const allowedOrigin = getServerEnv().NEXT_PUBLIC_APP_URL;

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) {
      return true;
    }
    const configuredUrl = new URL(allowedOrigin);
    return originUrl.origin === configuredUrl.origin;
  } catch {
    return false;
  }
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "local";
}

export function handleApiError(error: unknown): NextResponse {
  unstable_rethrow(error);

  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  if (error instanceof AuthServiceError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof LocationPreferenceError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof SavedItemError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof AdminUserError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof BookingError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  if (error instanceof PaymentError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  if (error instanceof ReferralError || error instanceof SocialGroupError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  if (error instanceof VenueError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  if (error instanceof ModerationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  if (error instanceof OrganiserError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof UploadValidationError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message || "Invalid input.",
        issues: error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  logServerEvent("error", "api.unhandled_error", { error });
  return NextResponse.json(
    { error: "An unexpected server error occurred." },
    { status: 500 },
  );
}
