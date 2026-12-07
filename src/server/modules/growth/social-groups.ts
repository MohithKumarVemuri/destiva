import { randomBytes } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import {
  bookings,
  cities,
  events,
  groupPlanParticipants,
  groupPlans,
  localities,
  organizers,
  profiles,
  type GroupPlanPaymentMode,
  type GroupPlanStatus,
  type GroupRsvpStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { deriveEventAvailability } from "@/server/modules/discovery/availability";
import { insertNotification } from "@/server/modules/notifications/service";
import { trackGrowthEvent } from "./analytics";

export class SocialGroupError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "SOCIAL_GROUP_ERROR") {
    super(message);
    this.name = "SocialGroupError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const createGroupPlanSchema = z.object({
  eventId: z.string().uuid("Invalid experience identifier."),
  title: z.string().trim().min(3, "Plan title must be at least 3 characters.").max(100),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  maxParticipants: z.coerce.number().int().min(2).max(20).default(6),
  paymentMode: z
    .enum(["individual_checkout", "host_covered"])
    .default("individual_checkout"),
});

export const groupPlanActionSchema = z.object({
  action: z.enum(["join", "leave", "cancel_plan"]),
});

function generatePlanCode(): string {
  return `GRP-${randomBytes(5).toString("hex").toUpperCase()}`;
}

export async function recordExperienceShare(
  db: AppDatabase,
  params: {
    userId?: string | null;
    eventId: string;
    channel?: string | null;
  },
): Promise<{ recorded: boolean }> {
  const [ev] = await db
    .select({ id: events.id, citySlug: cities.slug })
    .from(events)
    .innerJoin(cities, eq(events.cityId, cities.id))
    .where(eq(events.id, params.eventId))
    .limit(1);

  if (!ev) return { recorded: false };

  await trackGrowthEvent(db, {
    eventName: "experience_shared",
    userId: params.userId ?? null,
    citySlug: ev.citySlug,
    entityType: "event",
    entityId: ev.id,
    metadata: { channel: params.channel ?? "link_share" },
  });

  return { recorded: true };
}

export async function createGroupPlan(
  db: AppDatabase,
  params: { userId: string; rawInput: unknown },
): Promise<{ planId: string; planCode: string; sharePath: string }> {
  const input = createGroupPlanSchema.parse(params.rawInput);
  const now = new Date();

  return db.transaction(async (tx) => {
    const [evRow] = await tx
      .select({
        event: events,
        citySlug: cities.slug,
      })
      .from(events)
      .innerJoin(cities, eq(events.cityId, cities.id))
      .where(eq(events.id, input.eventId))
      .limit(1);

    if (!evRow) {
      throw new SocialGroupError("Experience not found.", 404, "EVENT_NOT_FOUND");
    }

    const ev = evRow.event;
    if (ev.status !== "published" && ev.status !== "full") {
      throw new SocialGroupError(
        "Group plans can only be created for active upcoming experiences.",
        409,
        "EVENT_NOT_OPEN",
      );
    }
    if (ev.endAt.getTime() <= now.getTime()) {
      throw new SocialGroupError(
        "Cannot create a group plan for an experience that already ended.",
        409,
        "EVENT_ENDED",
      );
    }

    const [profileRow] = await tx
      .select({ displayName: profiles.displayName })
      .from(profiles)
      .where(eq(profiles.userId, params.userId))
      .limit(1);

    const [creatorBooking] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.userId, params.userId),
          eq(bookings.eventId, ev.id),
          eq(bookings.status, "confirmed"),
        ),
      )
      .limit(1);

    const planCode = generatePlanCode();
    const [created] = await tx
      .insert(groupPlans)
      .values({
        planCode,
        eventId: ev.id,
        creatorUserId: params.userId,
        bookingId: creatorBooking?.id ?? null,
        title: input.title,
        note: input.note,
        maxParticipants: input.maxParticipants,
        paymentMode: input.paymentMode,
        status: "open",
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: groupPlans.id, planCode: groupPlans.planCode });

    if (!created) {
      throw new SocialGroupError("Failed to create group plan.", 500);
    }

    await tx.insert(groupPlanParticipants).values({
      groupPlanId: created.id,
      userId: params.userId,
      displayName: profileRow?.displayName ?? "DESTIVA Host",
      role: "host",
      rsvpStatus: "going",
      bookingId: creatorBooking?.id ?? null,
      joinedAt: now,
      updatedAt: now,
    });

    await trackGrowthEvent(tx, {
      eventName: "group_plan_created",
      userId: params.userId,
      citySlug: evRow.citySlug,
      entityType: "group_plan",
      entityId: created.id,
      metadata: {
        eventId: ev.id,
        maxParticipants: input.maxParticipants,
        paymentMode: input.paymentMode,
      },
    });

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.userId,
      action: "group_plan.created",
      targetType: "group_plan",
      targetId: created.id,
      metadata: { planCode: created.planCode, eventId: ev.id },
    });

    return {
      planId: created.id,
      planCode: created.planCode,
      sharePath: `/plans/${created.planCode}`,
    };
  });
}

export async function updateGroupPlanParticipation(
  db: AppDatabase,
  params: { userId: string; planCode: string; rawInput: unknown },
): Promise<{
  planCode: string;
  planStatus: GroupPlanStatus;
  viewerRsvp: GroupRsvpStatus | null;
}> {
  const input = groupPlanActionSchema.parse(params.rawInput);
  const now = new Date();

  return db.transaction(async (tx) => {
    const [planRow] = await tx
      .select({
        plan: groupPlans,
        eventEndAt: events.endAt,
        eventTitle: events.title,
        citySlug: cities.slug,
      })
      .from(groupPlans)
      .innerJoin(events, eq(groupPlans.eventId, events.id))
      .innerJoin(cities, eq(events.cityId, cities.id))
      .where(eq(groupPlans.planCode, params.planCode))
      .for("update")
      .limit(1);

    if (!planRow) {
      throw new SocialGroupError("Group plan not found.", 404, "PLAN_NOT_FOUND");
    }

    const { plan } = planRow;

    if (input.action === "cancel_plan") {
      if (plan.creatorUserId !== params.userId) {
        throw new SocialGroupError(
          "Only the group plan creator can cancel this plan.",
          403,
          "FORBIDDEN",
        );
      }

      await tx
        .update(groupPlans)
        .set({ status: "cancelled", updatedAt: now })
        .where(eq(groupPlans.id, plan.id));

      await tx
        .update(groupPlanParticipants)
        .set({ rsvpStatus: "cancelled", updatedAt: now })
        .where(eq(groupPlanParticipants.groupPlanId, plan.id));

      return {
        planCode: plan.planCode,
        planStatus: "cancelled",
        viewerRsvp: "cancelled",
      };
    }

    if (plan.status === "cancelled" || plan.status === "completed") {
      throw new SocialGroupError(
        `Group plan is ${plan.status} and cannot be modified.`,
        409,
        "PLAN_CLOSED",
      );
    }

    if (planRow.eventEndAt.getTime() <= now.getTime()) {
      throw new SocialGroupError("This experience has already ended.", 409, "EVENT_ENDED");
    }

    if (input.action === "leave") {
      if (plan.creatorUserId === params.userId) {
        throw new SocialGroupError(
          "Plan creator cannot leave directly. Cancel the group plan instead.",
          400,
          "HOST_CANNOT_LEAVE",
        );
      }

      await tx
        .update(groupPlanParticipants)
        .set({ rsvpStatus: "declined", updatedAt: now })
        .where(
          and(
            eq(groupPlanParticipants.groupPlanId, plan.id),
            eq(groupPlanParticipants.userId, params.userId),
          ),
        );

      return {
        planCode: plan.planCode,
        planStatus: plan.status,
        viewerRsvp: "declined",
      };
    }

    // Join action
    if (plan.status === "locked") {
      throw new SocialGroupError("This group plan is locked.", 409, "PLAN_LOCKED");
    }

    const currentParticipants = await tx
      .select()
      .from(groupPlanParticipants)
      .where(eq(groupPlanParticipants.groupPlanId, plan.id))
      .for("update");

    const existingViewer = currentParticipants.find(
      (p) => p.userId === params.userId,
    );
    const activeGoingCount = currentParticipants.filter(
      (p) => p.rsvpStatus === "going",
    ).length;

    if (
      (!existingViewer || existingViewer.rsvpStatus !== "going") &&
      activeGoingCount >= plan.maxParticipants
    ) {
      throw new SocialGroupError(
        `This group plan has reached its limit of ${plan.maxParticipants} members.`,
        409,
        "PLAN_FULL",
      );
    }

    const [profileRow, confirmedBooking] = await Promise.all([
      tx
        .select({ displayName: profiles.displayName })
        .from(profiles)
        .where(eq(profiles.userId, params.userId))
        .limit(1),
      tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.userId, params.userId),
            eq(bookings.eventId, plan.eventId),
            eq(bookings.status, "confirmed"),
          ),
        )
        .limit(1),
    ]);

    const viewerName = profileRow[0]?.displayName ?? "DESTIVA Member";
    const viewerBookingId = confirmedBooking[0]?.id ?? null;

    if (existingViewer) {
      await tx
        .update(groupPlanParticipants)
        .set({
          rsvpStatus: "going",
          displayName: viewerName,
          bookingId: viewerBookingId,
          updatedAt: now,
        })
        .where(eq(groupPlanParticipants.id, existingViewer.id));
    } else {
      await tx.insert(groupPlanParticipants).values({
        groupPlanId: plan.id,
        userId: params.userId,
        displayName: viewerName,
        role: "participant",
        rsvpStatus: "going",
        bookingId: viewerBookingId,
        joinedAt: now,
        updatedAt: now,
      });

      await insertNotification(tx, {
        recipientUserId: plan.creatorUserId,
        audience: "attendee",
        type: "group_plan_invite",
        title: `${viewerName} joined your group plan`,
        message: `${viewerName} joined "${plan.title}" for ${planRow.eventTitle}.`,
        eventId: plan.eventId,
        eventTitle: planRow.eventTitle,
        statusLabel: "Plan Updated",
        actionUrl: `/plans/${plan.planCode}`,
        dedupeKey: `plan:${plan.id}:join:${params.userId}`,
      });
    }

    await trackGrowthEvent(tx, {
      eventName: "group_plan_joined",
      userId: params.userId,
      citySlug: planRow.citySlug,
      entityType: "group_plan",
      entityId: plan.id,
    });

    return {
      planCode: plan.planCode,
      planStatus: plan.status,
      viewerRsvp: "going",
    };
  });
}

export interface PublicGroupPlanDto {
  planId: string;
  planCode: string;
  title: string;
  note: string | null;
  status: GroupPlanStatus;
  paymentMode: GroupPlanPaymentMode;
  paymentResponsibilityNotice: string;
  maxParticipants: number;
  goingCount: number;
  spotsRemainingInGroup: number;
  event: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    startAt: string;
    endAt: string;
    timezone: string;
    venueName: string;
    localityName: string | null;
    cityName: string;
    organizerName: string;
    priceMode: string;
    priceAmountInr: number | null;
    posterUrl: string | null;
    availabilityCanBook: boolean;
    availabilityLabel: string;
  };
  participants: Array<{
    displayName: string;
    role: string;
    rsvpStatus: GroupRsvpStatus;
    hasConfirmedBooking: boolean;
  }>;
  viewer: {
    isAuthenticated: boolean;
    isCreator: boolean;
    rsvpStatus: GroupRsvpStatus | null;
    hasConfirmedBooking: boolean;
    viewerBookingId: string | null;
  };
}

/**
 * Loads privacy-safe group plan details.
 * Strictly avoids exposing emails, phone numbers, or other participants' booking IDs.
 */
export async function getPublicGroupPlanView(
  db: AppDatabase,
  params: { planCode: string; viewerUserId?: string },
): Promise<PublicGroupPlanDto | null> {
  const [row] = await db
    .select({
      plan: groupPlans,
      event: events,
      cityName: cities.name,
      localityName: localities.name,
      organizerName: organizers.name,
    })
    .from(groupPlans)
    .innerJoin(events, eq(groupPlans.eventId, events.id))
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .where(eq(groupPlans.planCode, params.planCode))
    .limit(1);

  if (!row) return null;

  const participantRows = await db
    .select()
    .from(groupPlanParticipants)
    .where(
      and(
        eq(groupPlanParticipants.groupPlanId, row.plan.id),
        inArray(groupPlanParticipants.rsvpStatus, ["going", "invited", "cancelled"]),
      ),
    )
    .orderBy(desc(groupPlanParticipants.role), groupPlanParticipants.joinedAt);

  const goingList = participantRows.filter((p) => p.rsvpStatus === "going");
  const availability = deriveEventAvailability(
    {
      status: row.event.status,
      capacity: row.event.capacity,
      registeredCount: row.event.registeredCount,
      capacityReliable: row.event.capacityReliable,
      availabilityMode: row.event.availabilityMode,
      priceMode: row.event.priceMode,
      registrationOpenAt: row.event.registrationOpenAt,
      registrationCloseAt: row.event.registrationCloseAt,
    },
    new Date(),
  );

  const viewerPart = params.viewerUserId
    ? participantRows.find((p) => p.userId === params.viewerUserId)
    : undefined;

  let viewerBookingId: string | null = viewerPart?.bookingId ?? null;
  if (params.viewerUserId && !viewerBookingId) {
    const [ownBooking] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.userId, params.viewerUserId),
          eq(bookings.eventId, row.event.id),
          eq(bookings.status, "confirmed"),
        ),
      )
      .limit(1);
    viewerBookingId = ownBooking?.id ?? null;
  }

  return {
    planId: row.plan.id,
    planCode: row.plan.planCode,
    title: row.plan.title,
    note: row.plan.note,
    status: row.plan.status,
    paymentMode: row.plan.paymentMode,
    paymentResponsibilityNotice:
      row.plan.paymentMode === "individual_checkout"
        ? "Each participant completes their own booking & Razorpay payment individually. Joining a plan does not hold event capacity without a confirmed booking."
        : "Group coordinator is managing passes separately; each attendee still requires an active ticket at entry.",
    maxParticipants: row.plan.maxParticipants,
    goingCount: goingList.length,
    spotsRemainingInGroup: Math.max(0, row.plan.maxParticipants - goingList.length),
    event: {
      id: row.event.id,
      slug: row.event.slug,
      title: row.event.title,
      summary: row.event.summary,
      startAt: row.event.startAt.toISOString(),
      endAt: row.event.endAt.toISOString(),
      timezone: row.event.timezone,
      venueName: row.event.venueName,
      localityName: row.localityName,
      cityName: row.cityName,
      organizerName: row.organizerName,
      priceMode: row.event.priceMode,
      priceAmountInr: row.event.priceAmountInr,
      posterUrl: row.event.posterUrl,
      availabilityCanBook: availability.canBook,
      availabilityLabel: availability.label,
    },
    participants: goingList.map((p) => ({
      displayName: p.displayName.split(/\s+/)[0] || "Explorer",
      role: p.role,
      rsvpStatus: p.rsvpStatus,
      hasConfirmedBooking: Boolean(p.bookingId),
    })),
    viewer: {
      isAuthenticated: Boolean(params.viewerUserId),
      isCreator: Boolean(
        params.viewerUserId && params.viewerUserId === row.plan.creatorUserId,
      ),
      rsvpStatus: viewerPart?.rsvpStatus ?? null,
      hasConfirmedBooking: Boolean(viewerBookingId),
      viewerBookingId,
    },
  };
}
