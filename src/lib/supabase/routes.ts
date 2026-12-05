import { getSafeNextPath } from "./config";

export const PROTECTED_PAGE_PREFIXES = [
  "/profile",
  "/saved",
  "/bookings",
  "/organiser",
  "/venue",
  "/admin",
] as const;

export const PROTECTED_API_PREFIXES = [
  "/api/saved",
  "/api/organiser",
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
