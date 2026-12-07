import { eq } from "drizzle-orm";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import type { AppDatabase } from "@/db";
import {
  cities,
  localities,
  profiles,
  userRoles,
  users,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import { attributeReferralOnSignup } from "@/server/modules/growth/referrals";
import { hashPassword, verifyPassword } from "./password";
import {
  createSessionRecord,
  getSessionByRawToken,
  revokeSessionByToken,
  type AuthenticatedUser,
} from "./session";

export const registerInputSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(80, "Display name is too long"),
  citySlug: z.string().trim().optional(),
  localitySlug: z.string().trim().optional(),
  referralCode: z.string().trim().max(40).optional(),
});

export const loginInputSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required").max(128),
});

export class AuthServiceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "AuthServiceError";
    this.statusCode = statusCode;
  }
}

export async function registerUser(
  db: AppDatabase,
  rawInput: z.infer<typeof registerInputSchema>,
  userAgent?: string | null,
): Promise<{
  user: AuthenticatedUser;
  rawToken: string;
  expiresAt: Date;
}> {
  const input = registerInputSchema.parse(rawInput);
  const normalizedEmail = input.email.toLowerCase();

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    throw new AuthServiceError(
      "An account with this email already exists.",
      409,
    );
  }

  const targetCitySlug = input.citySlug || brandConfig.defaultCitySlug;
  const cityRow = await db
    .select({ id: cities.id })
    .from(cities)
    .where(eq(cities.slug, targetCitySlug))
    .limit(1);

  const cityId = cityRow[0]?.id ?? null;

  let localityId: string | null = null;
  if (cityId && input.localitySlug) {
    const locRow = await db
      .select({ id: localities.id })
      .from(localities)
      .where(eq(localities.slug, input.localitySlug))
      .limit(1);
    localityId = locRow[0]?.id ?? null;
  }

  const passwordHash = await hashPassword(input.password);

  const createdUser = await db.transaction(async (tx) => {
    const [insertedUser] = await tx
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        emailVerified: false,
        isDemoAccount: false,
        isActive: true,
      })
      .returning({ id: users.id });

    await tx.insert(profiles).values({
      userId: insertedUser.id,
      displayName: input.displayName,
      cityId,
      localityId,
      preferredLanguage: "en",
      preferences: { notificationsEmail: false },
    });

    // Always grant standard attendee role on public self-registration.
    await tx.insert(userRoles).values({
      userId: insertedUser.id,
      role: "attendee",
      status: "active",
    });

    return insertedUser;
  });

  await recordAuditLog(db, {
    actorUserId: createdUser.id,
    action: "auth.register",
    targetType: "user",
    targetId: createdUser.id,
    metadata: { citySlug: targetCitySlug },
  });

  await trackGrowthEvent(db, {
    eventName: "auth_registered",
    userId: createdUser.id,
    citySlug: targetCitySlug,
    entityType: "user",
    entityId: createdUser.id,
  });

  if (input.referralCode && input.referralCode.trim().length > 0) {
    await attributeReferralOnSignup(db, {
      newUserId: createdUser.id,
      referralCode: input.referralCode,
      citySlug: targetCitySlug,
    });
  }

  const session = await createSessionRecord(db, createdUser.id, userAgent);
  const loaded = await getSessionByRawToken(db, session.rawToken);
  if (!loaded) {
    throw new AuthServiceError("Failed to initialize user session.", 500);
  }

  return {
    user: loaded.user,
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export async function authenticateUser(
  db: AppDatabase,
  rawInput: z.infer<typeof loginInputSchema>,
  userAgent?: string | null,
): Promise<{
  user: AuthenticatedUser;
  rawToken: string;
  expiresAt: Date;
}> {
  const input = loginInputSchema.parse(rawInput);
  const normalizedEmail = input.email.toLowerCase();

  const found = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  const user = found[0];
  if (!user || !user.isActive) {
    throw new AuthServiceError("Invalid email or password.", 401);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AuthServiceError("Invalid email or password.", 401);
  }

  await recordAuditLog(db, {
    actorUserId: user.id,
    action: "auth.login",
    targetType: "user",
    targetId: user.id,
  });

  const session = await createSessionRecord(db, user.id, userAgent);
  const loaded = await getSessionByRawToken(db, session.rawToken);
  if (!loaded) {
    throw new AuthServiceError("Failed to initialize user session.", 500);
  }

  return {
    user: loaded.user,
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
  };
}

export async function logoutUser(
  db: AppDatabase,
  rawToken: string | undefined,
  actorUserId?: string,
): Promise<void> {
  if (rawToken) {
    await revokeSessionByToken(db, rawToken);
  }
  if (actorUserId) {
    await recordAuditLog(db, {
      actorUserId,
      action: "auth.logout",
      targetType: "user",
      targetId: actorUserId,
    });
  }
}
