import crypto from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getServerEnv } from "@/config/env";
import { type AppDatabase } from "@/db";
import {
  cities,
  localities,
  profiles,
  sessions,
  userRoles,
  users,
  type AppRole,
} from "@/db/schema";

export const SESSION_COOKIE_NAME = "destiva_session";
export const CITY_COOKIE_NAME = "destiva_city";
export const LOCALITY_COOKIE_NAME = "destiva_locality";

export interface AuthenticatedUser {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  cityId: string | null;
  citySlug: string | null;
  cityName: string | null;
  localityId: string | null;
  localitySlug: string | null;
  localityName: string | null;
  preferredLanguage: string;
  isDemoAccount: boolean;
  roles: AppRole[];
}

export interface SessionContext {
  sessionId: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}

export function hashSessionToken(rawToken: string): string {
  const secret = getServerEnv().SESSION_SECRET;
  return crypto
    .createHmac("sha256", secret)
    .update(rawToken)
    .digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export async function createSessionRecord(
  db: AppDatabase,
  userId: string,
  userAgent?: string | null,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const env = getServerEnv();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await db.insert(sessions).values({
    userId,
    tokenHash,
    userAgent: userAgent ? userAgent.slice(0, 255) : null,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function revokeSessionByToken(
  db: AppDatabase,
  rawToken: string,
): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function getSessionByRawToken(
  db: AppDatabase,
  rawToken: string,
): Promise<SessionContext | null> {
  if (!rawToken || rawToken.length < 16) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      isActive: users.isActive,
      isDemoAccount: users.isDemoAccount,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      cityId: profiles.cityId,
      localityId: profiles.localityId,
      preferredLanguage: profiles.preferredLanguage,
      citySlug: cities.slug,
      cityName: cities.name,
      localitySlug: localities.slug,
      localityName: localities.name,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .leftJoin(cities, eq(profiles.cityId, cities.id))
    .leftJoin(localities, eq(profiles.localityId, localities.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        eq(users.isActive, true),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) {
    return null;
  }

  const activeRoles = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(
      and(eq(userRoles.userId, row.userId), eq(userRoles.status, "active")),
    );

  const roles: AppRole[] =
    activeRoles.length > 0
      ? activeRoles.map((r) => r.role)
      : ["attendee"];

  return {
    sessionId: row.sessionId,
    expiresAt: row.expiresAt,
    user: {
      userId: row.userId,
      email: row.email,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      cityId: row.cityId,
      citySlug: row.citySlug,
      cityName: row.cityName,
      localityId: row.localityId,
      localitySlug: row.localitySlug,
      localityName: row.localityName,
      preferredLanguage: row.preferredLanguage,
      isDemoAccount: row.isDemoAccount,
      roles,
    },
  };
}
