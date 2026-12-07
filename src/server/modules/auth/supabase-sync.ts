import type { User as SupabaseUser } from "@supabase/supabase-js";
import { and, eq } from "drizzle-orm";
import { brandConfig } from "@/config/brand";
import type { AppDatabase } from "@/db";
import {
  cities,
  localities,
  profiles,
  userRoles,
  users,
  type AppRole,
} from "@/db/schema";
import type { SessionContext } from "./session";

const SUPABASE_PASSWORD_SENTINEL = "supabase-auth-managed";

function deriveDisplayName(supabaseUser: SupabaseUser, email: string): string {
  const meta = supabaseUser.user_metadata ?? {};
  const rawCandidate =
    (typeof meta.display_name === "string" && meta.display_name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    email.split("@")[0] ||
    "Member";

  const trimmed = rawCandidate.trim();
  if (trimmed.length >= 2) {
    return trimmed.slice(0, 80);
  }
  return "Member";
}

function readOptionalMetadataString(
  supabaseUser: SupabaseUser,
  key: string,
): string | null {
  const val = supabaseUser.user_metadata?.[key];
  return typeof val === "string" && val.trim().length > 0 ? val.trim() : null;
}

async function loadSyncedSessionByUserId(
  db: AppDatabase,
  appUserId: string,
  supabaseUserId: string,
): Promise<{ emailVerified: boolean; session: SessionContext } | null> {
  const [row] = await db
    .select({
      userId: users.id,
      email: users.email,
      isActive: users.isActive,
      emailVerified: users.emailVerified,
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
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .leftJoin(cities, eq(profiles.cityId, cities.id))
    .leftJoin(localities, eq(profiles.localityId, localities.id))
    .where(and(eq(users.id, appUserId), eq(users.isActive, true)))
    .limit(1);

  if (!row) {
    return null;
  }

  const activeRoles = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(and(eq(userRoles.userId, row.userId), eq(userRoles.status, "active")));

  const roles: AppRole[] =
    activeRoles.length > 0 ? activeRoles.map((r) => r.role) : ["attendee"];

  return {
    emailVerified: row.emailVerified,
    session: {
      sessionId: `supabase:${supabaseUserId}`,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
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
    },
  };
}

/**
 * Ensures a Supabase-authenticated user has synchronized `users`, `profiles`,
 * and `user_roles` rows in PostgreSQL, then returns the canonical SessionContext.
 */
export async function syncAndLoadSupabaseSession(
  db: AppDatabase,
  supabaseUser: SupabaseUser,
): Promise<SessionContext | null> {
  const rawEmail = supabaseUser.email?.trim().toLowerCase();
  if (!rawEmail) {
    return null;
  }

  const isEmailConfirmed = Boolean(supabaseUser.email_confirmed_at);

  // Fast read-only path for returning verified users to avoid blind writes on every SSR/API call.
  const fastLoaded = await loadSyncedSessionByUserId(
    db,
    supabaseUser.id,
    supabaseUser.id,
  );
  if (fastLoaded && (!isEmailConfirmed || fastLoaded.emailVerified)) {
    return fastLoaded.session;
  }

  let [existingUser] = await db
    .select({
      id: users.id,
      email: users.email,
      isActive: users.isActive,
      emailVerified: users.emailVerified,
      isDemoAccount: users.isDemoAccount,
    })
    .from(users)
    .where(eq(users.id, supabaseUser.id))
    .limit(1);

  if (!existingUser) {
    [existingUser] = await db
      .select({
        id: users.id,
        email: users.email,
        isActive: users.isActive,
        emailVerified: users.emailVerified,
        isDemoAccount: users.isDemoAccount,
      })
      .from(users)
      .where(eq(users.email, rawEmail))
      .limit(1);
  }

  if (existingUser && !existingUser.isActive) {
    return null;
  }

  const displayName = deriveDisplayName(supabaseUser, rawEmail);
  const avatarUrl = readOptionalMetadataString(supabaseUser, "avatar_url");
  const citySlug =
    readOptionalMetadataString(supabaseUser, "city_slug") ??
    brandConfig.defaultCitySlug;
  const localitySlug = readOptionalMetadataString(
    supabaseUser,
    "locality_slug",
  );

  let appUserId = existingUser?.id;

  const [cityRow] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(eq(cities.slug, citySlug))
    .limit(1);

  const cityId = cityRow?.id ?? null;
  let localityId: string | null = null;

  if (cityId && localitySlug) {
    const [locRow] = await db
      .select({ id: localities.id })
      .from(localities)
      .where(
        and(eq(localities.cityId, cityId), eq(localities.slug, localitySlug)),
      )
      .limit(1);
    localityId = locRow?.id ?? null;
  }

  if (!appUserId) {
    await db.transaction(async (tx) => {
      await tx
        .insert(users)
        .values({
          id: supabaseUser.id,
          email: rawEmail,
          passwordHash: SUPABASE_PASSWORD_SENTINEL,
          emailVerified: isEmailConfirmed,
          isDemoAccount: false,
          isActive: true,
        })
        .onConflictDoNothing();

      const [resolved] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, rawEmail))
        .limit(1);

      if (!resolved) {
        return;
      }

      appUserId = resolved.id;

      await tx
        .insert(profiles)
        .values({
          userId: resolved.id,
          displayName,
          avatarUrl,
          cityId,
          localityId,
          preferredLanguage: "en",
          preferences: { notificationsEmail: false },
        })
        .onConflictDoNothing({ target: profiles.userId });

      await tx
        .insert(userRoles)
        .values({
          userId: resolved.id,
          role: "attendee",
          status: "active",
        })
        .onConflictDoNothing({
          target: [userRoles.userId, userRoles.role],
        });
    });
  } else {
    if (isEmailConfirmed && !existingUser.emailVerified) {
      await db
        .update(users)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(users.id, appUserId));
    }

    await db
      .insert(profiles)
      .values({
        userId: appUserId,
        displayName,
        avatarUrl,
        cityId,
        localityId,
        preferredLanguage: "en",
        preferences: { notificationsEmail: false },
      })
      .onConflictDoNothing({ target: profiles.userId });

    await db
      .insert(userRoles)
      .values({
        userId: appUserId,
        role: "attendee",
        status: "active",
      })
      .onConflictDoNothing({
        target: [userRoles.userId, userRoles.role],
      });
  }

  if (!appUserId) {
    return null;
  }

  const loaded = await loadSyncedSessionByUserId(
    db,
    appUserId,
    supabaseUser.id,
  );
  return loaded?.session ?? null;
}
