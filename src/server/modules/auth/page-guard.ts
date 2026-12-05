import { redirect } from "next/navigation";
import type { AppRole } from "@/db/schema";
import { hasAnyRole } from "./rbac";
import type { SessionContext } from "./session";
import { getCurrentSession } from "./session-cookies";

/**
 * Server Component route guard. Redirects unauthenticated visitors to login,
 * and unauthorized users to `/unauthorized`.
 */
export async function requirePageRole(
  allowedRoles?: readonly AppRole[],
  returnTo?: string,
): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) {
    const target = returnTo
      ? `/auth/login?next=${encodeURIComponent(returnTo)}`
      : "/auth/login";
    redirect(target);
  }

  if (allowedRoles && !hasAnyRole(session.user, allowedRoles)) {
    redirect("/unauthorized");
  }

  return session;
}
