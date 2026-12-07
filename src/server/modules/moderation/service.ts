import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import {
  auditLogs,
  categories,
  cities,
  events,
  moderationReports,
  organizers,
  venues,
  type ReportStatus,
  type VerificationStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { insertNotification } from "@/server/modules/notifications/service";
import { evaluateListingQuality } from "@/server/modules/organiser/service";

export class ModerationError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "MODERATION_ERROR") {
    super(message);
    this.name = "ModerationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const submitReportSchema = z.object({
  targetType: z.enum(["event", "organizer", "venue"]),
  targetId: z.string().uuid("Invalid target identifier."),
  reason: z.enum([
    "inaccurate_details",
    "pricing_or_capacity_mismatch",
    "safety_concern",
    "unauthorised_host",
    "other",
  ]),
  details: z
    .string()
    .trim()
    .max(600)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const verifyEntitySchema = z.object({
  entityType: z.enum(["organizer", "venue"]),
  entityId: z.string().uuid(),
  verificationStatus: z.enum([
    "under_review",
    "verified",
    "rejected",
    "suspended",
  ]),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const moderateEventSchema = z.object({
  eventId: z.string().uuid(),
  decision: z.enum(["approve", "reject", "suspend"]),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const resolveReportSchema = z.object({
  reportId: z.string().uuid(),
  status: z.enum(["under_review", "resolved", "dismissed"]),
  resolutionNotes: z
    .string()
    .trim()
    .max(400)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export async function submitModerationReport(
  db: AppDatabase,
  params: {
    reporterUserId: string;
    rawInput: unknown;
  },
): Promise<{ reportId: string; status: ReportStatus }> {
  const input = submitReportSchema.parse(params.rawInput);

  if (input.targetType === "event") {
    const [found] = await db
      .select({ id: events.id })
      .from(events)
      .where(eq(events.id, input.targetId))
      .limit(1);
    if (!found) throw new ModerationError("Listing not found.", 404);
  } else if (input.targetType === "organizer") {
    const [found] = await db
      .select({ id: organizers.id })
      .from(organizers)
      .where(eq(organizers.id, input.targetId))
      .limit(1);
    if (!found) throw new ModerationError("Organiser not found.", 404);
  } else {
    const [found] = await db
      .select({ id: venues.id })
      .from(venues)
      .where(eq(venues.id, input.targetId))
      .limit(1);
    if (!found) throw new ModerationError("Venue not found.", 404);
  }

  const [created] = await db
    .insert(moderationReports)
    .values({
      reporterUserId: params.reporterUserId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details,
      status: "open",
    })
    .returning({ id: moderationReports.id, status: moderationReports.status });

  await recordAuditLog(db, {
    actorUserId: params.reporterUserId,
    action: "moderation.report_submitted",
    targetType: input.targetType,
    targetId: input.targetId,
    metadata: { reportId: created!.id, reason: input.reason },
  });

  return { reportId: created!.id, status: created!.status };
}

export async function reviewEntityVerification(
  db: AppDatabase,
  params: {
    actorUserId: string;
    rawInput: unknown;
  },
): Promise<{ entityId: string; verificationStatus: VerificationStatus }> {
  const input = verifyEntitySchema.parse(params.rawInput);
  const now = new Date();

  if (input.entityType === "organizer") {
    const [org] = await db
      .select()
      .from(organizers)
      .where(eq(organizers.id, input.entityId))
      .limit(1);

    if (!org) throw new ModerationError("Organiser profile not found.", 404);

    await db
      .update(organizers)
      .set({ verificationStatus: input.verificationStatus, updatedAt: now })
      .where(eq(organizers.id, org.id));

    await insertNotification(db, {
      recipientUserId: org.ownerUserId,
      audience: "organiser",
      type: "verification_updated",
      title: `Organiser verification: ${input.verificationStatus.replace("_", " ")}`,
      message:
        input.note ??
        `Your organiser profile (${org.name}) verification status was updated to ${input.verificationStatus.replace("_", " ")}.`,
      eventTitle: org.name,
      statusLabel: input.verificationStatus,
      actionUrl: "/organiser",
    });

    await recordAuditLog(db, {
      actorUserId: params.actorUserId,
      action: "admin.organizer_verification_updated",
      targetType: "organizer",
      targetId: org.id,
      metadata: {
        from: org.verificationStatus,
        to: input.verificationStatus,
        note: input.note,
      },
    });

    return {
      entityId: org.id,
      verificationStatus: input.verificationStatus,
    };
  }

  const [venueRow] = await db
    .select({
      venue: venues,
      ownerUserId: organizers.ownerUserId,
    })
    .from(venues)
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .where(eq(venues.id, input.entityId))
    .limit(1);

  if (!venueRow) throw new ModerationError("Venue profile not found.", 404);

  await db
    .update(venues)
    .set({ verificationStatus: input.verificationStatus, updatedAt: now })
    .where(eq(venues.id, venueRow.venue.id));

  await insertNotification(db, {
    recipientUserId: venueRow.ownerUserId,
    audience: "venue",
    type: "verification_updated",
    title: `Venue verification: ${input.verificationStatus.replace("_", " ")}`,
    message:
      input.note ??
      `Venue ${venueRow.venue.name} verification status was updated to ${input.verificationStatus.replace("_", " ")}.`,
    eventTitle: venueRow.venue.name,
    statusLabel: input.verificationStatus,
    actionUrl: "/venue",
  });

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: "admin.venue_verification_updated",
    targetType: "venue",
    targetId: venueRow.venue.id,
    metadata: {
      from: venueRow.venue.verificationStatus,
      to: input.verificationStatus,
      note: input.note,
    },
  });

  return {
    entityId: venueRow.venue.id,
    verificationStatus: input.verificationStatus,
  };
}

export async function moderateEventListing(
  db: AppDatabase,
  params: {
    actorUserId: string;
    rawInput: unknown;
  },
): Promise<{ eventId: string; status: "published" | "rejected" | "archived" }> {
  const input = moderateEventSchema.parse(params.rawInput);
  const now = new Date();

  const [row] = await db
    .select({
      event: events,
      ownerUserId: organizers.ownerUserId,
    })
    .from(events)
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .where(eq(events.id, input.eventId))
    .limit(1);

  if (!row) throw new ModerationError("Event listing not found.", 404);

  const nextStatus =
    input.decision === "approve"
      ? "published"
      : input.decision === "suspend"
        ? "archived"
        : "rejected";
  await db
    .update(events)
    .set({
      status: nextStatus,
      publishedAt:
        nextStatus === "published" ? row.event.publishedAt ?? now : row.event.publishedAt,
      updatedAt: now,
    })
    .where(eq(events.id, row.event.id));

  await insertNotification(db, {
    recipientUserId: row.ownerUserId,
    audience: "organiser",
    type: "moderation_action",
    title:
      nextStatus === "published"
        ? `Listing approved · ${row.event.title}`
        : nextStatus === "archived"
          ? `Listing suspended · ${row.event.title}`
          : `Listing rejected · ${row.event.title}`,
    message:
      input.note ??
      (nextStatus === "published"
        ? "Your event passed moderation review and is now live in discovery."
        : nextStatus === "archived"
          ? "Your event was taken down by moderation and removed from public discovery."
          : "Your event submission requires updates before it can go live."),
    eventId: row.event.id,
    eventTitle: row.event.title,
    statusLabel:
      nextStatus === "published"
        ? "Published"
        : nextStatus === "archived"
          ? "Suspended"
          : "Rejected",
    actionUrl: "/organiser",
  });

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: `admin.event_${input.decision}`,
    targetType: "event",
    targetId: row.event.id,
    metadata: { from: row.event.status, to: nextStatus, note: input.note },
  });

  return { eventId: row.event.id, status: nextStatus };
}

export async function resolveModerationReport(
  db: AppDatabase,
  params: {
    actorUserId: string;
    rawInput: unknown;
  },
): Promise<{ reportId: string; status: ReportStatus }> {
  const input = resolveReportSchema.parse(params.rawInput);
  const now = new Date();

  const [existing] = await db
    .select()
    .from(moderationReports)
    .where(eq(moderationReports.id, input.reportId))
    .limit(1);

  if (!existing) throw new ModerationError("Report not found.", 404);

  await db
    .update(moderationReports)
    .set({
      status: input.status,
      resolutionNotes: input.resolutionNotes,
      resolvedByUserId: params.actorUserId,
      resolvedAt: input.status === "resolved" || input.status === "dismissed" ? now : null,
      updatedAt: now,
    })
    .where(eq(moderationReports.id, existing.id));

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: "admin.report_reviewed",
    targetType: existing.targetType,
    targetId: existing.targetId,
    metadata: { reportId: existing.id, status: input.status },
  });

  return { reportId: existing.id, status: input.status };
}

export async function listAdminModerationWorkspace(db: AppDatabase) {
  const [orgRows, venueRows, pendingEvents, reports, recentAudit] =
    await Promise.all([
      db
        .select({
          id: organizers.id,
          name: organizers.name,
          organizerType: organizers.organizerType,
          verificationStatus: organizers.verificationStatus,
          cityName: cities.name,
          operatingArea: organizers.operatingArea,
          isDemoContent: organizers.isDemoContent,
          createdAt: organizers.createdAt,
        })
        .from(organizers)
        .leftJoin(cities, eq(organizers.cityId, cities.id))
        .orderBy(desc(organizers.createdAt))
        .limit(40),
      db
        .select({
          id: venues.id,
          name: venues.name,
          address: venues.address,
          verificationStatus: venues.verificationStatus,
          cityName: cities.name,
          isDemoContent: venues.isDemoContent,
          createdAt: venues.createdAt,
        })
        .from(venues)
        .innerJoin(cities, eq(venues.cityId, cities.id))
        .orderBy(desc(venues.createdAt))
        .limit(40),
      db
        .select({
          event: events,
          organizerName: organizers.name,
          categoryName: categories.name,
        })
        .from(events)
        .innerJoin(organizers, eq(events.organizerId, organizers.id))
        .innerJoin(categories, eq(events.categoryId, categories.id))
        .orderBy(desc(events.createdAt))
        .limit(60),
      db
        .select()
        .from(moderationReports)
        .orderBy(desc(moderationReports.createdAt))
        .limit(40),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          targetType: auditLogs.targetType,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(12),
    ]);

  const reportedEventIds = new Set(
    reports
      .filter(
        (r) =>
          r.targetType === "event" &&
          (r.status === "open" || r.status === "under_review"),
      )
      .map((r) => r.targetId),
  );

  // Detect potential duplicate titles on the same calendar day across active listings
  const titleDayCounts = new Map<string, number>();
  for (const row of pendingEvents) {
    if (["cancelled", "rejected", "archived"].includes(row.event.status)) continue;
    const key = `${row.event.title.trim().toLowerCase()}|${row.event.startAt.toISOString().slice(0, 10)}`;
    titleDayCounts.set(key, (titleDayCounts.get(key) ?? 0) + 1);
  }

  const queueEvents = pendingEvents
    .filter(
      (row) =>
        row.event.status === "pending_review" ||
        row.event.status === "rejected" ||
        reportedEventIds.has(row.event.id),
    )
    .map((row) => {
      const quality = evaluateListingQuality({
        posterUrl: row.event.posterUrl,
        cancellationPolicy: row.event.cancellationPolicy,
        supportContact: row.event.supportContact,
        localityId: row.event.localityId,
        address: row.event.address,
        capacity: row.event.capacity,
        capacityReliable: row.event.capacityReliable,
        priceMode: row.event.priceMode,
        availabilityMode: row.event.availabilityMode,
      });
      const dupKey = `${row.event.title.trim().toLowerCase()}|${row.event.startAt.toISOString().slice(0, 10)}`;
      return {
        id: row.event.id,
        title: row.event.title,
        slug: row.event.slug,
        status: row.event.status,
        organizerName: row.organizerName,
        categoryName: row.categoryName,
        isDemoContent: row.event.isDemoContent,
        qualityScorePercent: quality.scorePercent,
        qualityMissing: quality.missingFields,
        potentialDuplicate: (titleDayCounts.get(dupKey) ?? 0) > 1,
        hasOpenReport: reportedEventIds.has(row.event.id),
        createdAt: row.event.createdAt,
      };
    });

  return {
    organizers: orgRows,
    venues: venueRows,
    pendingEvents: queueEvents,
    reports,
    recentAudit,
  };
}
