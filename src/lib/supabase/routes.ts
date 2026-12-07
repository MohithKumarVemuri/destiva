import { getSafeNextPath } from "./config";

export const PROTECTED_PAGE_PREFIXES = [
  "/profile",
  "/saved",
  "/bookings",
  "/checkout",
  "/organiser",
  "/venue",
  "/admin",
] as const;

export const PROTECTED_API_PREFIXES = [
  "/api/saved",
  "/api/bookings",
  "/api/checkout",
  "/api/payments",
  "/api/refunds",
  "/api/growth/referrals",
  "/api/growth/preferences",
  "/api/growth/plans",
  "/api/profile",
  "/api/notifications",
  "/api/organiser",
  "/api/venue",
  "/api/venues/reservations",
  "/api/admin",
  "/api/reports",
  "/api/uploads",
] as const;

export const AUTH_PAGE_PATHS = ["/auth/login", "/auth/register"] as const;

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isProtectedPagePath(pathname: string): boolean {
  return PROTECTED_PAGE_PREFIXES.some((prefix) =>
    matchesPrefix(pathname, prefix),
  );
}

export function isProtectedApiPath(pathname: string): boolean {
  return PROTECTED_API_PREFIXES.some((prefix) =>
    matchesPrefix(pathname, prefix),
  );
}

export function isAuthPagePath(pathname: string): boolean {
  return AUTH_PAGE_PATHS.some((path) => matchesPrefix(pathname, path));
}

export function buildLoginRedirectPath(
  pathname: string,
  search = "",
): string {
  const safeNext = getSafeNextPath(`${pathname}${search}`, "/");
  return `/auth/login?next=${encodeURIComponent(safeNext)}`;
}
