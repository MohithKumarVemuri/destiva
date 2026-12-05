import type { AppRole } from "@/db/schema";
import type { AuthenticatedUser, SessionContext } from "./session";

export class AuthorizationError extends Error {
  public readonly statusCode: number;
  public readonly code: "UNAUTHENTICATED" | "FORBIDDEN";

  constructor(
    code: "UNAUTHENTICATED" | "FORBIDDEN",
    message: string,
  ) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
    this.statusCode = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

export const ROLE_LABELS: Record<AppRole, string> = {
  attendee: "Attendee",
  organiser: "Organiser",
  venue_manager: "Venue Manager",
  admin: "Administrator",
};

export function hasAnyRole(
  user: Pick<AuthenticatedUser, "roles"> | null | undefined,
  allowedRoles: readonly AppRole[],
): boolean {
  if (!user) {
    return false;
  }
  return allowedRoles.some((role) => user.roles.includes(role));
}

export function assertAuthenticated(
  session: SessionContext | null,
): SessionContext {
  if (!session) {
    throw new AuthorizationError(
      "UNAUTHENTICATED",
      "Authentication is required to access this resource.",
    );
  }
  return session;
}

export function assertHasRole(
  session: SessionContext | null,
  allowedRoles: readonly AppRole[],
): SessionContext {
  const authed = assertAuthenticated(session);
  if (!hasAnyRole(authed.user, allowedRoles)) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You do not have permission to perform this action.",
    );
  }
  return authed;
}
