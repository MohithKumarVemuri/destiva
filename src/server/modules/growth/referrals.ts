import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  bookings,
  loyaltyBadges,
  profiles,
  referralProfiles,
  referrals,
  users,
  type ReferralRewardType,
  type ReferralStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { insertNotification } from "@/server/modules/notifications/service";
import { trackGrowthEvent } from "./analytics";

export class ReferralError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "REFERRAL_ERROR") {
    super(message);
    this.name = "ReferralError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

type DbOrTx = AppDatabase | Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

function buildReferralCodeForUser(userId: string): string {
  const hash = createHash("sha256")
    .update(`destiva:ref:${userId}`)
    .digest("hex")
    .toUpperCase()
    .slice(0, 6);
  const rand = randomBytes(1).toString("hex").toUpperCase();
  return `DST-${hash}${rand}`;
}

/**
 * Retrieves or provisions an opaque shareable referral code (zero PII inside code).
 */
export async function getOrCreateReferralCode(
  db: AppDatabase,
  userId: string,
): Promise<string> {
  const [existing] = await db
    .select({ code: referralProfiles.code })
    .from(referralProfiles)
    .where(eq(referralProfiles.userId, userId))
    .limit(1);

  if (existing) {
    return existing.code;
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    const candidate = buildReferralCodeForUser(
      attempt === 0 ? userId : `${userId}:${attempt}:${Date.now()}`,
    );
    await db
      .insert(referralProfiles)
      .values({ userId, code: candidate })
      .onConflictDoNothing({ target: referralProfiles.userId });

    const [loaded] = await db
      .select({ code: referralProfiles.code })
      .from(referralProfiles)
      .where(eq(referralProfiles.userId, userId))
      .limit(1);
    if (loaded) return loaded.code;
  }

  throw new ReferralError("Could not provision referral code.", 500);
}

/**
 * Attributes a signup to a referrer with anti-self-referral, single-claim, and abuse safeguards.
 */
export async function attributeReferralOnSignup(
  db: AppDatabase,
  params: {
    newUserId: string;
    referralCode: string;
    citySlug?: string | null;
  },
): Promise<{
  attributed: boolean;
  status?: ReferralStatus;
  reason?: string;
}> {
  const normalizedCode = params.referralCode.trim().toUpperCase();
  if (!normalizedCode || normalizedCode.length < 5 || normalizedCode.length > 32) {
    return { attributed: false, reason: "INVALID_FORMAT" };
  }

  const [refOwner] = await db
    .select({ userId: referralProfiles.userId })
    .from(referralProfiles)
    .where(eq(referralProfiles.code, normalizedCode))
    .limit(1);

  if (!refOwner) {
    return { attributed: false, reason: "CODE_NOT_FOUND" };
  }

  if (refOwner.userId === params.newUserId) {
    throw new ReferralError(
      "Self-referrals are not permitted.",
      400,
      "SELF_REFERRAL_FORBIDDEN",
    );
  }

  const [newUser] = await db
    .select({ isDemoAccount: users.isDemoAccount, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, params.newUserId))
    .limit(1);

  if (!newUser || !newUser.isActive || newUser.isDemoAccount) {
    return { attributed: false, reason: "INELIGIBLE_ACCOUNT" };
  }

  const [alreadyAttributed] = await db
    .select({ id: referrals.id })
    .from(referrals)
    .where(eq(referrals.referredUserId, params.newUserId))
    .limit(1);

  if (alreadyAttributed) {
    return { attributed: false, reason: "ALREADY_ATTRIBUTED" };
  }

  // Anti-abuse burst cap: max 10 pending unverified attributions per hour per referrer
  const existingForReferrer = await db
    .select({ createdAt: referrals.createdAt })
    .from(referrals)
    .where(eq(referrals.referrerUserId, refOwner.userId));
  const lastHourCount = existingForReferrer.filter(
    (r) => Date.now() - r.createdAt.getTime() <= 3_600_000,
  ).length;
  if (lastHourCount >= 10) {
    return { attributed: false, reason: "RATE_LIMIT_GUARD" };
  }

  const now = new Date();
  const [inserted] = await db
    .insert(referrals)
    .values({
      referrerUserId: refOwner.userId,
      referredUserId: params.newUserId,
      referralCode: normalizedCode,
      status: "attributed",
      rewardType: "none",
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: referrals.referredUserId })
    .returning({ id: referrals.id, status: referrals.status });

  if (!inserted) {
    return { attributed: false, reason: "ALREADY_ATTRIBUTED" };
  }

  await trackGrowthEvent(db, {
    eventName: "referral_attributed",
    userId: params.newUserId,
    citySlug: params.citySlug ?? null,
    entityType: "referral",
    entityId: inserted.id,
    metadata: { code: normalizedCode },
  });

  await recordAuditLog(db, {
    actorUserId: params.newUserId,
    action: "referral.attributed",
    targetType: "referral",
    targetId: inserted.id,
    metadata: { referrerUserId: refOwner.userId },
  });

  return { attributed: true, status: inserted.status };
}

/**
 * Transitions an attributed referral -> qualified -> reward_granted (non-monetary perk only)
 * strictly after the referred user completes a verified non-cancelled booking or gate check-in.
 * Atomic & idempotent against duplicate triggers.
 */
export async function qualifyReferralIfEligibleInTx(
  tx: DbOrTx,
  params: {
    referredUserId: string;
    sourceBookingId: string;
    citySlug?: string | null;
  },
): Promise<{ qualified: boolean }> {
  const [refRow] = await tx
    .select()
    .from(referrals)
    .where(
      and(
        eq(referrals.referredUserId, params.referredUserId),
        eq(referrals.status, "attributed"),
      ),
    )
    .limit(1);

  if (!refRow || refRow.referrerUserId === refRow.referredUserId) {
    return { qualified: false };
  }

  // Confirm booking is still active (never qualify on cancelled/unpaid/failed bookings)
  const [bookingRow] = await tx
    .select({ id: bookings.id, status: bookings.status })
    .from(bookings)
    .where(eq(bookings.id, params.sourceBookingId))
    .limit(1);

  if (!bookingRow || bookingRow.status !== "confirmed") {
    return { qualified: false };
  }

  const now = new Date();
  const rewardType: ReferralRewardType = "early_access_perk";
  const rewardLabel = "Early access perk unlocked for upcoming city drops (Non-monetary)";

  const updated = await tx
    .update(referrals)
    .set({
      status: "reward_granted",
      rewardType,
      rewardLabel,
      qualifiedAt: now,
      rewardGrantedAt: now,
      updatedAt: now,
    })
    .where(and(eq(referrals.id, refRow.id), eq(referrals.status, "attributed")))
    .returning({ id: referrals.id });

  if (updated.length === 0) {
    return { qualified: false };
  }

  await tx
    .insert(loyaltyBadges)
    .values({
      userId: refRow.referrerUserId,
      badgeCode: "referral_champion",
      title: "Trusted City Ambassador",
      description: "Invited an explorer who completed a verified DESTIVA booking.",
      perkLabel: "Early-access drops & referral perk eligibility",
      sourceBookingId: params.sourceBookingId,
      earnedAt: now,
    })
    .onConflictDoNothing({
      target: [loyaltyBadges.userId, loyaltyBadges.badgeCode],
    });

  await trackGrowthEvent(tx, {
    eventName: "referral_qualified",
    userId: refRow.referrerUserId,
    citySlug: params.citySlug ?? null,
    entityType: "referral",
    entityId: refRow.id,
  });

  await insertNotification(tx, {
    recipientUserId: refRow.referrerUserId,
    audience: "attendee",
    type: "referral_updated",
    title: "Referral verified · Early-access perk unlocked",
    message:
      "A friend you invited completed their first verified DESTIVA booking. Non-monetary ambassador recognition is active on your profile.",
    bookingId: params.sourceBookingId,
    statusLabel: "Reward Granted",
    actionUrl: "/profile",
    dedupeKey: `referral:reward:${refRow.id}`,
  });

  await recordAuditLog(tx as unknown as AppDatabase, {
    actorUserId: params.referredUserId,
    action: "referral.reward_granted",
    targetType: "referral",
    targetId: refRow.id,
    metadata: {
      referrerUserId: refRow.referrerUserId,
      rewardType,
      sourceBookingId: params.sourceBookingId,
    },
  });

  return { qualified: true };
}

export interface ReferralDashboardDto {
  referralCode: string;
  sharePath: string;
  stats: {
    totalAttributed: number;
    qualifiedOrRewarded: number;
    pendingQualification: number;
  };
  policyNotice: string;
  history: Array<{
    id: string;
    maskedInvitee: string;
    status: ReferralStatus;
    rewardType: ReferralRewardType;
    rewardLabel: string | null;
    createdAt: string;
    qualifiedAt: string | null;
  }>;
}

export async function getReferralDashboardForUser(
  db: AppDatabase,
  userId: string,
): Promise<ReferralDashboardDto> {
  const code = await getOrCreateReferralCode(db, userId);

  const rows = await db
    .select({
      referral: referrals,
      inviteeName: profiles.displayName,
    })
    .from(referrals)
    .leftJoin(profiles, eq(referrals.referredUserId, profiles.userId))
    .where(eq(referrals.referrerUserId, userId))
    .orderBy(desc(referrals.createdAt));

  return {
    referralCode: code,
    sharePath: `/auth/register?ref=${encodeURIComponent(code)}`,
    stats: {
      totalAttributed: rows.length,
      qualifiedOrRewarded: rows.filter(
        (r) =>
          r.referral.status === "qualified" ||
          r.referral.status === "reward_granted",
      ).length,
      pendingQualification: rows.filter(
        (r) => r.referral.status === "attributed",
      ).length,
    },
    policyNotice:
      "Rewards are currently non-monetary recognition & early-access perks. Self-referrals and duplicate reward claims are blocked automatically.",
    history: rows.map((r, idx) => ({
      id: r.referral.id,
      maskedInvitee: r.inviteeName
        ? `${r.inviteeName.trim().slice(0, 1).toUpperCase()}***`
        : `Invitee #${idx + 1}`,
      status: r.referral.status,
      rewardType: r.referral.rewardType,
      rewardLabel: r.referral.rewardLabel,
      createdAt: r.referral.createdAt.toISOString(),
      qualifiedAt: r.referral.qualifiedAt
        ? r.referral.qualifiedAt.toISOString()
        : null,
    })),
  };
}
