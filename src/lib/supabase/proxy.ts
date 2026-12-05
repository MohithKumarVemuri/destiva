import * as supabaseSsr from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeNextPath, getSupabasePublicConfig } from "./config";
import {
  buildLoginRedirectPath,
  isAuthPagePath,
  isProtectedApiPath,
  isProtectedPagePath,
} from "./routes";

const LOCAL_SESSION_COOKIE_NAME = "destiva_session";

function applyResponseCookiesAndHeaders(
  source: NextResponse,
  target: NextResponse,
): NextResponse {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  source.headers.forEach((value, key) => {
    if (
      key === "cache-control" ||
      key === "expires" ||
      key === "pragma"
    ) {
      target.headers.set(key, value);
    }
  });
  return target;
}

function buildLoginRedirect(
  request: NextRequest,
  source?: NextResponse,
): NextResponse {
  const loginTarget = buildLoginRedirectPath(
    request.nextUrl.pathname,
    request.nextUrl.search,
  );
  const loginUrl = new URL(loginTarget, request.url);

  const redirectResponse = NextResponse.redirect(loginUrl);
  return source
    ? applyResponseCookiesAndHeaders(source, redirectResponse)
    : redirectResponse;
}

function buildUnauthorizedJson(source?: NextResponse): NextResponse {
  const response = NextResponse.json(
    {
      error: "Authentication is required to access this resource.",
      code: "UNAUTHENTICATED",
    },
    { status: 401 },
  );
  return source
    ? applyResponseCookiesAndHeaders(source, response)
    : response;
}

export async function updateSession(
  request: NextRequest,
): Promise<NextResponse> {
  const config = getSupabasePublicConfig();
  const { pathname } = request.nextUrl;

  if (!config) {
    // Local PGlite fallback mode: optimistic perimeter check via local session cookie.
    // Full session + role verification still runs inside requirePageRole / assertHasRole.
    const hasLocalSession = Boolean(
      request.cookies.get(LOCAL_SESSION_COOKIE_NAME)?.value,
    );

    if (!hasLocalSession && isProtectedPagePath(pathname)) {
      return buildLoginRedirect(request);
    }
    if (!hasLocalSession && isProtectedApiPath(pathname)) {
      return buildUnauthorizedJson();
    }

    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = supabaseSsr.createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // Do not run logic between createServerClient and getClaims() so cookie syncing stays intact.
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);

  if (!isAuthenticated && isProtectedPagePath(pathname)) {
    return buildLoginRedirect(request, supabaseResponse);
  }

  if (!isAuthenticated && isProtectedApiPath(pathname)) {
    return buildUnauthorizedJson(supabaseResponse);
  }

  if (isAuthenticated && isAuthPagePath(pathname)) {
    const nextUrl = request.nextUrl.clone();
    const safeNext = getSafeNextPath(
      request.nextUrl.searchParams.get("next"),
      "/",
    );
    const parsedTarget = new URL(safeNext, request.url);
    nextUrl.pathname = parsedTarget.pathname;
    nextUrl.search = parsedTarget.search;
    return applyResponseCookiesAndHeaders(
      supabaseResponse,
      NextResponse.redirect(nextUrl),
    );
  }

  return supabaseResponse;
}
