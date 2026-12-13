import crypto from "node:crypto";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  bookings,
  categories,
  cities,
  eventMedia,
  events,
  localities,
  organizers,
  tickets,
  userRoles,
  type EventStatus,
  type EventType,
  type IndoorOutdoorMode,
  type PriceMode,
  type VerificationStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import {
  getOrganizerOwnerUserId,
  notifyEventScheduleOrStatusChanged,
} from "@/server/modules/notifications/service";
import { initiateBookingRefund } from "@/server/modules/payments/refunds";

export class OrganiserError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "OrganiserError";
    this.statusCode = statusCode;
  }
}

export const ORGANIZER_TYPES = [
  "community",
  "venue",
  "sports_club",
  "cultural",
  "cafe_hospitality",
  "workshop_host",
  "other",
] as const;

export const onboardingInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organisation or host name must be at least 2 characters.")
    .max(100, "Name cannot exceed 100 characters."),
  contactName: z
    .string()
    .trim()
    .min(2, "Contact person name is required.")
    .max(80),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid contact email.")
    .transform((v) => v.toLowerCase()),
  contactPhone: z
    .string()
    .trim()
    .min(8, "Enter a valid contact phone number.")
    .max(20),
  organizerType: z.enum(ORGANIZER_TYPES).default("community"),
  citySlug: z.string().trim().min(1, "Select an active city."),
  operatingArea: z
    .string()
    .trim()
    .min(2, "Specify your operating area or localities.")
    .max(120),
  websiteUrl: z
    .string()
    .trim()
    .max(240)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || /^https?:\/\/.+/i.test(v),
      "Website / social profile must start with http:// or https://",
    ),
  description: z
    .string()
    .trim()
    .min(20, "Describe your events or community in at least 20 characters.")
    .max(1000),
  acceptPolicy: z
    .boolean()
    .refine((v) => v === true, "You must agree to the listing & safety policy."),
});

export type OnboardingInput = z.infer<typeof onboardingInputSchema>;

const ALLOWED_PUBLISH_TRANSITIONS: Record<EventStatus, readonly EventStatus[]> = {
  draft: ["draft", "pending_review", "published", "archived"],
  pending_review: ["draft", "pending_review", "published", "archived"],
  published: ["draft", "published", "full", "cancelled", "archived"],
  full: ["draft", "published", "full", "cancelled", "archived"],
  cancelled: ["draft", "cancelled", "archived"],
  completed: ["completed", "archived"],
  rejected: ["draft", "pending_review", "archived"],
  archived: ["draft", "archived"],
};

export const eventWriteSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(4, "Title must be at least 4 characters.")
      .max(140, "Title cannot exceed 140 characters."),
    summary: z
      .string()
      .trim()
      .min(12, "Short summary must be at least 12 characters.")
      .max(280, "Summary cannot exceed 280 characters."),
    description: z
      .string()
      .trim()
      .min(24, "Full description must be at least 24 characters.")
      .max(5000),
    categoryId: z.string().uuid("Select a valid category."),
    subcategoryId: z
      .string()
      .uuid()
      .nullable()
      .optional()
      .transform((v) => v || null),
    eventType: z
      .enum([
        "one_time",
        "recurring",
        "sports_slot",
        "tournament",
        "class_workshop",
        "meetup",
        "party",
        "drive",
        "other",
      ])
      .default("one_time"),
    startAt: z.string().datetime({ offset: true, message: "Invalid start date/time." }),
    endAt: z.string().datetime({ offset: true, message: "Invalid end date/time." }),
    registrationCloseAt: z
      .string()
      .datetime({ offset: true, message: "Invalid registration closing date/time." })
      .nullable()
      .optional(),
    citySlug: z.string().trim().min(1),
    localitySlug: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    venueName: z.string().trim().min(2, "Venue name is required.").max(140),
    address: z.string().trim().min(5, "Full address is required.").max(300),
    indoorOutdoor: z
      .enum(["indoor", "outdoor", "hybrid", "unspecified"])
      .default("unspecified"),
    priceMode: z.enum(["free", "paid", "enquiry"]).default("free"),
    priceAmountInr: z.number().int().min(0).max(100000).nullable().optional(),
    feeNotes: z
      .string()
      .trim()
      .max(280)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    capacity: z.number().int().min(1).max(10000).nullable().optional(),
    capacityReliable: z.boolean().default(false),
    availabilityMode: z
      .enum(["instant", "request_only", "enquiry_only"])
      .default("instant"),
    ageRestriction: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    eligibilityNotes: z
      .string()
      .trim()
      .max(400)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    includedItems: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    whatToBring: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    rulesAndSafety: z
      .string()
      .trim()
      .max(800)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    accessibilityDetails: z
      .string()
      .trim()
      .max(400)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    cancellationPolicy: z
      .string()
      .trim()
      .max(600)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    supportContact: z
      .string()
      .trim()
      .max(120)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    posterUrl: z
      .string()
      .trim()
      .max(300)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null))
      .refine(
        (v) => {
          if (v === null) return true;
          if (
            v.startsWith("/api/uploads/posters/") ||
            v.startsWith("/demo-posters/")
          ) {
            return true;
          }
          try {
            const parsed = new URL(v);
            if (parsed.protocol !== "https:") return false;
            const env = getServerEnv();
            const bucket = env.SUPABASE_STORAGE_BUCKET || "posters";
            const expectedPrefix = `/storage/v1/object/public/${bucket}/`;
            if (!parsed.pathname.startsWith(expectedPrefix)) return false;
            if (env.NEXT_PUBLIC_SUPABASE_URL) {
              const allowedHost = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname;
              return parsed.hostname === allowedHost;
            }
            return /^[a-z0-9-]+\.supabase\.co$/i.test(parsed.hostname);
          } catch {
            return false;
          }
        },
        "Poster must be uploaded or chosen from valid assets.",
      ),
    targetStatus: z
      .enum(["draft", "pending_review", "published"])
      .default("draft"),
  })
  .superRefine((val, ctx) => {
    const start = new Date(val.startAt);
    const end = new Date(val.endAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      ctx.addIssue({
        code: "custom",
        path: ["endAt"],
        message: "Provide valid start and end timestamps.",
      });
    } else if (end <= start) {
      ctx.addIssue({
        code: "custom",
        path: ["endAt"],
        message: "End time must be after start time.",
      });
    }

    if (val.registrationCloseAt) {
      const regClose = new Date(val.registrationCloseAt);
      if (Number.isNaN(regClose.getTime()) || regClose > end) {
        ctx.addIssue({
          code: "custom",
          path: ["registrationCloseAt"],
          message: "Registration closing deadline cannot be after the event ends.",
        });
      }
    }

    if (
      val.priceMode === "paid" &&
      (val.priceAmountInr === null ||
        val.priceAmountInr === undefined ||
        val.priceAmountInr <= 0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["priceAmountInr"],
        message: "Paid listings must specify a ticket/slot price in ₹.",
      });
    }
  });

export type EventWriteInput = z.infer<typeof eventWriteSchema>;

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return base || "item";
}

async function ensureUniqueEventSlug(
  db: AppDatabase,
  title: string,
): Promise<string> {
  const base = slugify(title);
  const [existing] = await db
    .select({ id: events.id })
    .from(events)
    .where(eq(events.slug, base))
    .limit(1);
  if (!existing) {
    return base;
  }
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base}-${suffix}`;
}

async function ensureUniqueOrganizerSlug(
  db: AppDatabase,
  name: string,
): Promise<string> {
  const base = slugify(name);
  const [existing] = await db
    .select({ id: organizers.id })
    .from(organizers)
    .where(eq(organizers.slug, base))
    .limit(1);
  if (!existing) {
    return base;
  }
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${base}-${suffix}`;
}

export interface OrganizerProfileDto {
  id: string;
  ownerUserId: string;
  name: string;
  slug: string;
  description: string | null;
  organizerType: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  websiteUrl: string | null;
  cityId: string | null;
  citySlug: string | null;
  cityName: string | null;
  operatingArea: string | null;
  verificationStatus: VerificationStatus;
  policyAcceptedAt: string | null;
  isDemoContent: boolean;
}

export async function getOrganizerForUser(
  db: AppDatabase,
  userId: string,
): Promise<OrganizerProfileDto | null> {
  const [row] = await db
    .select({
      organizer: organizers,
      citySlug: cities.slug,
      cityName: cities.name,
    })
    .from(organizers)
    .leftJoin(cities, eq(organizers.cityId, cities.id))
    .where(eq(organizers.ownerUserId, userId))
    .orderBy(asc(organizers.createdAt))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.organizer.id,
    ownerUserId: row.organizer.ownerUserId,
    name: row.organizer.name,
    slug: row.organizer.slug,
    description: row.organizer.description,
    organizerType: row.organizer.organizerType,
    contactName: row.organizer.contactName,
    contactEmail: row.organizer.contactEmail,
    contactPhone: row.organizer.contactPhone,
    websiteUrl: row.organizer.websiteUrl,
    cityId: row.organizer.cityId,
    citySlug: row.citySlug,
    cityName: row.cityName,
    operatingArea: row.organizer.operatingArea,
    verificationStatus: row.organizer.verificationStatus,
    policyAcceptedAt: row.organizer.policyAcceptedAt
      ? row.organizer.policyAcceptedAt.toISOString()
      : null,
    isDemoContent: row.organizer.isDemoContent,
  };
}

export async function upsertOrganizerProfile(
  db: AppDatabase,
  userId: string,
  rawInput: OnboardingInput,
): Promise<OrganizerProfileDto> {
  const input = onboardingInputSchema.parse(rawInput);

  const [cityRow] = await db
    .select({ id: cities.id, slug: cities.slug, name: cities.name })
    .from(cities)
    .where(and(eq(cities.slug, input.citySlug), eq(cities.isActive, true)))
    .limit(1);

  if (!cityRow) {
    throw new OrganiserError("Selected city is not active.", 400);
  }

  const [existing] = await db
    .select()
    .from(organizers)
    .where(eq(organizers.ownerUserId, userId))
    .limit(1);

  const now = new Date();
  let organizerId: string;

  if (existing) {
    await db
      .update(organizers)
      .set({
        name: input.name,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        organizerType: input.organizerType,
        cityId: cityRow.id,
        operatingArea: input.operatingArea,
        websiteUrl: input.websiteUrl,
        description: input.description,
        policyAcceptedAt: existing.policyAcceptedAt ?? now,
        updatedAt: now,
      })
      .where(eq(organizers.id, existing.id));

    organizerId = existing.id;

    await recordAuditLog(db, {
      actorUserId: userId,
      action: "organizer.updated",
      targetType: "organizer",
      targetId: organizerId,
      metadata: { name: input.name },
    });
  } else {
    const slug = await ensureUniqueOrganizerSlug(db, input.name);
    const [inserted] = await db
      .insert(organizers)
      .values({
        ownerUserId: userId,
        name: input.name,
        slug,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        organizerType: input.organizerType,
        cityId: cityRow.id,
        operatingArea: input.operatingArea,
        websiteUrl: input.websiteUrl,
        description: input.description,
        policyAcceptedAt: now,
        verificationStatus: "submitted",
        isDemoContent: false,
      })
      .returning({ id: organizers.id });

    organizerId = inserted.id;

    await db
      .insert(userRoles)
      .values({
        userId,
        role: "organiser",
        status: "active",
      })
      .onConflictDoNothing({ target: [userRoles.userId, userRoles.role] });

    await recordAuditLog(db, {
      actorUserId: userId,
      action: "organizer.onboarded",
      targetType: "organizer",
      targetId: organizerId,
      metadata: { name: input.name, verificationStatus: "submitted" },
    });

    await trackGrowthEvent(db, {
      eventName: "organiser_onboarded",
      userId,
      citySlug: cityRow.slug,
      entityType: "organizer",
      entityId: organizerId,
    });
  }

  const loaded = await getOrganizerForUser(db, userId);
  if (!loaded) {
    throw new OrganiserError("Failed to load organiser profile.", 500);
  }
  return loaded;
}

export interface ListingQualitySummary {
  scorePercent: number;
  readyForLaunch: boolean;
  missingFields: string[];
}

/**
 * Evaluates marketplace quality readiness for an experience listing.
 * Never fabricates trust; measures tangible attendee safety and clarity fields.
 */
export function evaluateListingQuality(ev: {
  posterUrl?: string | null;
  cancellationPolicy?: string | null;
  supportContact?: string | null;
  localityId?: string | null;
  localityName?: string | null;
  address: string;
  capacity: number | null;
  capacityReliable: boolean;
  priceMode: PriceMode;
  availabilityMode: "instant" | "request_only" | "enquiry_only";
}): ListingQualitySummary {
  const checks: Array<{ label: string; ok: boolean }> = [
    { label: "poster image", ok: Boolean(ev.posterUrl) },
    { label: "cancellation policy", ok: Boolean(ev.cancellationPolicy?.trim()) },
    { label: "support contact", ok: Boolean(ev.supportContact?.trim()) },
    { label: "neighbourhood locality", ok: Boolean(ev.localityId || ev.localityName) },
    { label: "full street address", ok: ev.address.trim().length >= 12 },
    {
      label: "verified capacity/availability",
      ok:
        ev.availabilityMode === "enquiry_only" ||
        (ev.capacity !== null && ev.capacity > 0 && ev.capacityReliable),
    },
  ];
  const passed = checks.filter((c) => c.ok).length;
  const missingFields = checks.filter((c) => !c.ok).map((c) => c.label);
  const scorePercent = Math.round((passed / checks.length) * 100);
  return {
    scorePercent,
    readyForLaunch: missingFields.length === 0,
    missingFields,
  };
}

export interface OrganizerEventSummaryDto {
  id: string;
  slug: string;
  title: string;
  status: EventStatus;
  eventType: EventType;
  startAt: string;
  endAt: string;
  venueName: string;
  localityName: string | null;
  categoryName: string;
  priceMode: PriceMode;
  priceAmountInr: number | null;
  capacity: number | null;
  registeredCount: number;
  capacityReliable: boolean;
  posterUrl: string | null;
  isDemoContent: boolean;
  quality: ListingQualitySummary;
  updatedAt: string;
}

export async function getOrganizerEvents(
  db: AppDatabase,
  organizerId: string,
  statusFilter?: EventStatus | "all",
): Promise<OrganizerEventSummaryDto[]> {
  const conditions = [eq(events.organizerId, organizerId)];
  if (statusFilter && statusFilter !== "all") {
    conditions.push(eq(events.status, statusFilter));
  }

  const rows = await db
    .select({
      event: events,
      categoryName: categories.name,
      localityName: localities.name,
    })
    .from(events)
    .innerJoin(categories, eq(events.categoryId, categories.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .where(and(...conditions))
    .orderBy(desc(events.updatedAt));

  return rows.map((r) => ({
    id: r.event.id,
    slug: r.event.slug,
    title: r.event.title,
    status: r.event.status,
    eventType: r.event.eventType,
    startAt: r.event.startAt.toISOString(),
    endAt: r.event.endAt.toISOString(),
    venueName: r.event.venueName,
    localityName: r.localityName,
    categoryName: r.categoryName,
    priceMode: r.event.priceMode,
    priceAmountInr: r.event.priceAmountInr,
    capacity: r.event.capacity,
    registeredCount: r.event.registeredCount,
    capacityReliable: r.event.capacityReliable,
    posterUrl: r.event.posterUrl,
    isDemoContent: r.event.isDemoContent,
    quality: evaluateListingQuality({
      posterUrl: r.event.posterUrl,
      cancellationPolicy: r.event.cancellationPolicy,
      supportContact: r.event.supportContact,
      localityId: r.event.localityId,
      localityName: r.localityName,
      address: r.event.address,
      capacity: r.event.capacity,
      capacityReliable: r.event.capacityReliable,
      priceMode: r.event.priceMode,
      availabilityMode: r.event.availabilityMode,
    }),
    updatedAt: r.event.updatedAt.toISOString(),
  }));
}

export interface OrganizerEventEditableDto {
  id: string;
  organizerId: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  categoryId: string;
  subcategoryId: string | null;
  eventType: EventType;
  status: EventStatus;
  startAt: string;
  endAt: string;
  registrationCloseAt: string | null;
  citySlug: string;
  localitySlug: string | null;
  venueName: string;
  address: string;
  indoorOutdoor: IndoorOutdoorMode;
  priceMode: PriceMode;
  priceAmountInr: number | null;
  feeNotes: string | null;
  capacity: number | null;
  capacityReliable: boolean;
  availabilityMode: "instant" | "request_only" | "enquiry_only";
  ageRestriction: string | null;
  eligibilityNotes: string | null;
  includedItems: string | null;
  whatToBring: string | null;
  rulesAndSafety: string | null;
  accessibilityDetails: string | null;
  cancellationPolicy: string | null;
  supportContact: string | null;
  posterUrl: string | null;
}

export async function getOrganizerEventForEdit(
  db: AppDatabase,
  input: { eventId: string; organizerId: string | null; isAdmin: boolean },
): Promise<OrganizerEventEditableDto | null> {
  const [row] = await db
    .select({
      event: events,
      citySlug: cities.slug,
      localitySlug: localities.slug,
    })
    .from(events)
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .where(eq(events.id, input.eventId))
    .limit(1);

  if (!row) {
    return null;
  }

  if (!input.isAdmin && row.event.organizerId !== input.organizerId) {
    throw new OrganiserError(
      "You do not have permission to manage this event.",
      403,
    );
  }

  return {
    id: row.event.id,
    organizerId: row.event.organizerId,
    slug: row.event.slug,
    title: row.event.title,
    summary: row.event.summary,
    description: row.event.description,
    categoryId: row.event.categoryId,
    subcategoryId: row.event.subcategoryId,
    eventType: row.event.eventType,
    status: row.event.status,
    startAt: row.event.startAt.toISOString(),
    endAt: row.event.endAt.toISOString(),
    registrationCloseAt: row.event.registrationCloseAt
      ? row.event.registrationCloseAt.toISOString()
      : null,
    citySlug: row.citySlug,
    localitySlug: row.localitySlug,
    venueName: row.event.venueName,
    address: row.event.address,
    indoorOutdoor: row.event.indoorOutdoor,
    priceMode: row.event.priceMode,
    priceAmountInr: row.event.priceAmountInr,
    feeNotes: row.event.feeNotes,
    capacity: row.event.capacity,
    capacityReliable: row.event.capacityReliable,
    availabilityMode: row.event.availabilityMode,
    ageRestriction: row.event.ageRestriction,
    eligibilityNotes: row.event.eligibilityNotes,
    includedItems: row.event.includedItems,
    whatToBring: row.event.whatToBring,
    rulesAndSafety: row.event.rulesAndSafety,
    accessibilityDetails: row.event.accessibilityDetails,
    cancellationPolicy: row.event.cancellationPolicy,
    supportContact: row.event.supportContact,
    posterUrl: row.event.posterUrl,
  };
}

async function resolveEventTaxonomyAndLocation(
  db: AppDatabase,
  input: EventWriteInput,
) {
  const [cityRow] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(and(eq(cities.slug, input.citySlug), eq(cities.isActive, true)))
    .limit(1);
  if (!cityRow) {
    throw new OrganiserError("Selected city is not active.", 400);
  }

  let localityRow: {
    id: string;
    latitude: number | null;
    longitude: number | null;
  } | null = null;
  if (input.localitySlug) {
    const [found] = await db
      .select({
        id: localities.id,
        latitude: localities.latitude,
        longitude: localities.longitude,
      })
      .from(localities)
      .where(
        and(
          eq(localities.cityId, cityRow.id),
          eq(localities.slug, input.localitySlug),
          eq(localities.isActive, true),
        ),
      )
      .limit(1);
    if (!found) {
      throw new OrganiserError("Selected locality was not found.", 400);
    }
    localityRow = found;
  }

  const [catRow] = await db
    .select({ id: categories.id, parentId: categories.parentId })
    .from(categories)
    .where(and(eq(categories.id, input.categoryId), eq(categories.isActive, true)))
    .limit(1);
  if (!catRow || catRow.parentId !== null) {
    throw new OrganiserError("Select a valid top-level category.", 400);
  }

  let subcategoryId: string | null = null;
  if (input.subcategoryId) {
    const [subRow] = await db
      .select({ id: categories.id, parentId: categories.parentId })
      .from(categories)
      .where(
        and(
          eq(categories.id, input.subcategoryId),
          eq(categories.isActive, true),
        ),
      )
      .limit(1);
    if (!subRow || subRow.parentId !== catRow.id) {
      throw new OrganiserError(
        "Selected subcategory does not belong to the chosen category.",
        400,
      );
    }
    subcategoryId = subRow.id;
  }

  return { cityRow, localityRow, catRow, subcategoryId };
}

function normalizePriceAmount(
  priceMode: PriceMode,
  priceAmountInr: number | null | undefined,
): number | null {
  if (priceMode === "free") return 0;
  if (priceMode === "enquiry") return null;
  return priceAmountInr ?? null;
}

export async function createOrganizerEvent(
  db: AppDatabase,
  params: {
    actorUserId: string;
    organizer: OrganizerProfileDto;
    isAdmin: boolean;
    rawInput: unknown;
  },
): Promise<{ id: string; slug: string; status: EventStatus }> {
  const input = eventWriteSchema.parse(params.rawInput);

  if (params.organizer.verificationStatus === "suspended" && !params.isAdmin) {
    throw new OrganiserError(
      "This organiser account is suspended and cannot create listings.",
      403,
    );
  }

  if (
    input.targetStatus === "published" &&
    params.organizer.verificationStatus !== "verified" &&
    !params.isAdmin
  ) {
    throw new OrganiserError(
      "Verified organiser status is required to publish directly. Save as draft or submit for review.",
      403,
    );
  }

  // Duplicate listing guard for same organiser, normalized title, and overlapping 4-hour schedule window
  const targetStartMs = new Date(input.startAt).getTime();
  const normalizedTitle = input.title.trim().toLowerCase();
  const existingOrgEvents = await db
    .select({
      id: events.id,
      title: events.title,
      startAt: events.startAt,
      status: events.status,
    })
    .from(events)
    .where(
      and(
        eq(events.organizerId, params.organizer.id),
        ne(events.status, "cancelled"),
        ne(events.status, "rejected"),
        ne(events.status, "archived"),
      ),
    );

  const duplicate = existingOrgEvents.find(
    (ev) =>
      ev.title.trim().toLowerCase() === normalizedTitle &&
      Math.abs(ev.startAt.getTime() - targetStartMs) <= 4 * 3_600_000,
  );
  if (duplicate) {
    throw new OrganiserError(
      `Duplicate listing detected: "${duplicate.title}" is already scheduled in this time window.`,
      409,
    );
  }

  const { cityRow, localityRow, catRow, subcategoryId } =
    await resolveEventTaxonomyAndLocation(db, input);

  const slug = await ensureUniqueEventSlug(db, input.title);
  const now = new Date();
  const normalizedPrice = normalizePriceAmount(
    input.priceMode,
    input.priceAmountInr,
  );

  const [inserted] = await db
    .insert(events)
    .values({
      organizerId: params.organizer.id,
      title: input.title,
      slug,
      summary: input.summary,
      description: input.description,
      categoryId: catRow.id,
      subcategoryId,
      eventType: input.eventType,
      status: input.targetStatus,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      registrationCloseAt: input.registrationCloseAt
        ? new Date(input.registrationCloseAt)
        : null,
      timezone: "Asia/Kolkata",
      venueName: input.venueName,
      address: input.address,
      cityId: cityRow.id,
      localityId: localityRow?.id ?? null,
      latitude: localityRow?.latitude ?? null,
      longitude: localityRow?.longitude ?? null,
      indoorOutdoor: input.indoorOutdoor,
      priceMode: input.priceMode,
      priceAmountInr: normalizedPrice,
      feeNotes: input.feeNotes,
      capacity: input.capacity ?? null,
      registeredCount: 0,
      capacityReliable: input.capacityReliable,
      availabilityMode: input.availabilityMode,
      ageRestriction: input.ageRestriction,
      eligibilityNotes: input.eligibilityNotes,
      includedItems: input.includedItems,
      whatToBring: input.whatToBring,
      rulesAndSafety: input.rulesAndSafety,
      accessibilityDetails: input.accessibilityDetails,
      cancellationPolicy: input.cancellationPolicy,
      supportContact: input.supportContact,
      posterUrl: input.posterUrl,
      isDemoContent: false,
      publishedAt: input.targetStatus === "published" ? now : null,
    })
    .returning({ id: events.id, slug: events.slug, status: events.status });

  if (input.posterUrl) {
    await db.insert(eventMedia).values({
      eventId: inserted.id,
      storagePath: input.posterUrl,
      altText: `${input.title} poster`,
      mediaType: "poster",
      sortOrder: 0,
    });
  }

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: "event.created",
    targetType: "event",
    targetId: inserted.id,
    metadata: { status: inserted.status, slug: inserted.slug },
  });

  return inserted;
}

export async function updateOrganizerEvent(
  db: AppDatabase,
  params: {
    actorUserId: string;
    organizerId: string | null;
    isVerifiedOrganizer: boolean;
    isAdmin: boolean;
    eventId: string;
    rawInput: unknown;
  },
): Promise<{ id: string; slug: string; status: EventStatus }> {
  const input = eventWriteSchema.parse(params.rawInput);

  const [existing] = await db
    .select()
    .from(events)
    .where(eq(events.id, params.eventId))
    .limit(1);

  if (!existing) {
    throw new OrganiserError("Event listing not found.", 404);
  }

  if (!params.isAdmin && existing.organizerId !== params.organizerId) {
    throw new OrganiserError(
      "You do not have permission to edit this event.",
      403,
    );
  }

  if (
    input.targetStatus === "published" &&
    !params.isVerifiedOrganizer &&
    !params.isAdmin
  ) {
    throw new OrganiserError(
      "Verified organiser status is required to publish directly. Save as draft or submit for review.",
      403,
    );
  }

  const { cityRow, localityRow, catRow, subcategoryId } =
    await resolveEventTaxonomyAndLocation(db, input);

  const now = new Date();
  const normalizedPrice = normalizePriceAmount(
    input.priceMode,
    input.priceAmountInr,
  );

  await db
    .update(events)
    .set({
      title: input.title,
      summary: input.summary,
      description: input.description,
      categoryId: catRow.id,
      subcategoryId,
      eventType: input.eventType,
      status: input.targetStatus,
      startAt: new Date(input.startAt),
      endAt: new Date(input.endAt),
      registrationCloseAt: input.registrationCloseAt
        ? new Date(input.registrationCloseAt)
        : null,
      venueName: input.venueName,
      address: input.address,
      cityId: cityRow.id,
      localityId: localityRow?.id ?? null,
      latitude: localityRow?.latitude ?? null,
      longitude: localityRow?.longitude ?? null,
      indoorOutdoor: input.indoorOutdoor,
      priceMode: input.priceMode,
      priceAmountInr: normalizedPrice,
      feeNotes: input.feeNotes,
      capacity: input.capacity ?? null,
      capacityReliable: input.capacityReliable,
      availabilityMode: input.availabilityMode,
      ageRestriction: input.ageRestriction,
      eligibilityNotes: input.eligibilityNotes,
      includedItems: input.includedItems,
      whatToBring: input.whatToBring,
      rulesAndSafety: input.rulesAndSafety,
      accessibilityDetails: input.accessibilityDetails,
      cancellationPolicy: input.cancellationPolicy,
      supportContact: input.supportContact,
      posterUrl: input.posterUrl,
      publishedAt:
        input.targetStatus === "published"
          ? existing.publishedAt ?? now
          : existing.publishedAt,
      updatedAt: now,
    })
    .where(eq(events.id, existing.id));

  await db
    .delete(eventMedia)
    .where(
      and(eq(eventMedia.eventId, existing.id), eq(eventMedia.mediaType, "poster")),
    );
  if (input.posterUrl) {
    await db.insert(eventMedia).values({
      eventId: existing.id,
      storagePath: input.posterUrl,
      altText: `${input.title} poster`,
      mediaType: "poster",
      sortOrder: 0,
    });
  }

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: "event.updated",
    targetType: "event",
    targetId: existing.id,
    metadata: { status: input.targetStatus },
  });

  const scheduleOrLocationChanged =
    existing.startAt.getTime() !== new Date(input.startAt).getTime() ||
    existing.endAt.getTime() !== new Date(input.endAt).getTime() ||
    existing.venueName !== input.venueName ||
    existing.address !== input.address;

  if (scheduleOrLocationChanged) {
    const ownerUserId =
      (await getOrganizerOwnerUserId(db, existing.organizerId)) ??
      params.actorUserId;
    await notifyEventScheduleOrStatusChanged(db, {
      eventId: existing.id,
      eventTitle: input.title,
      eventSlug: existing.slug,
      organiserOwnerUserId: ownerUserId,
      changeKind: "updated",
      summaryMessage: `Schedule or venue updated to ${input.venueName}. Check updated event pass details.`,
    });
  }

  return { id: existing.id, slug: existing.slug, status: input.targetStatus };
}

export const statusTransitionSchema = z.object({
  status: z.enum([
    "draft",
    "pending_review",
    "published",
    "cancelled",
    "archived",
  ]),
  cancellationReason: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export async function transitionOrganizerEventStatus(
  db: AppDatabase,
  params: {
    actorUserId: string;
    organizerId: string | null;
    isVerifiedOrganizer: boolean;
    isAdmin: boolean;
    eventId: string;
    rawInput: unknown;
  },
): Promise<{ id: string; status: EventStatus }> {
  const input = statusTransitionSchema.parse(params.rawInput);

  const [existing] = await db
    .select()
    .from(events)
    .where(eq(events.id, params.eventId))
    .limit(1);

  if (!existing) {
    throw new OrganiserError("Event listing not found.", 404);
  }

  if (!params.isAdmin && existing.organizerId !== params.organizerId) {
    throw new OrganiserError(
      "You do not have permission to update this event status.",
      403,
    );
  }

  const allowed = ALLOWED_PUBLISH_TRANSITIONS[existing.status] ?? [];
  if (!allowed.includes(input.status)) {
    throw new OrganiserError(
      `Cannot transition event from ${existing.status} to ${input.status}.`,
      400,
    );
  }

  if (
    input.status === "published" &&
    !params.isVerifiedOrganizer &&
    !params.isAdmin
  ) {
    throw new OrganiserError(
      "Verified organiser status is required to publish directly. Submit for review instead.",
      403,
    );
  }

  const now = new Date();
  await db
    .update(events)
    .set({
      status: input.status,
      publishedAt:
        input.status === "published"
          ? existing.publishedAt ?? now
          : existing.publishedAt,
      cancellationReason:
        input.status === "cancelled"
          ? input.cancellationReason ??
            existing.cancellationReason ??
            "Cancelled by the organiser."
          : input.status === "published"
            ? null
            : existing.cancellationReason,
      updatedAt: now,
    })
    .where(eq(events.id, existing.id));

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: "event.status_changed",
    targetType: "event",
    targetId: existing.id,
    metadata: { from: existing.status, to: input.status },
  });

  if (input.status === "cancelled") {
    const ownerUserId =
      (await getOrganizerOwnerUserId(db, existing.organizerId)) ??
      params.actorUserId;
    await notifyEventScheduleOrStatusChanged(db, {
      eventId: existing.id,
      eventTitle: existing.title,
      eventSlug: existing.slug,
      organiserOwnerUserId: ownerUserId,
      changeKind: "cancelled",
      summaryMessage:
        input.cancellationReason ??
        "This experience has been cancelled by the organiser. Active digital passes are voided and paid passes are scheduled for full refund.",
    });

    const paidBookingsToRefund = await db
      .select({
        id: bookings.id,
        bookingRef: bookings.bookingRef,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.eventId, existing.id),
          inArray(bookings.status, ["confirmed", "pending"]),
          inArray(bookings.paymentStatus, ["paid_sandbox", "partially_refunded"]),
        ),
      );

    for (const paidBooking of paidBookingsToRefund) {
      try {
        await initiateBookingRefund(db, {
          actorUserId: params.actorUserId,
          isAdmin: params.isAdmin,
          rawInput: {
            bookingId: paidBooking.id,
            reason:
              input.cancellationReason ??
              "Experience cancelled by organiser — full automatic refund initiated.",
            idempotencyKey: `rfnd_org_cancel_${existing.id}_${paidBooking.id}`,
          },
        });
      } catch (refundErr) {
        await recordAuditLog(db, {
          actorUserId: params.actorUserId,
          action: "event.cancel_refund_failed",
          targetType: "booking",
          targetId: paidBooking.id,
          metadata: {
            eventId: existing.id,
            bookingRef: paidBooking.bookingRef,
            error:
              refundErr instanceof Error ? refundErr.message : String(refundErr),
          },
        });
      }
    }

    await db
      .update(bookings)
      .set({
        status: "cancelled",
        cancelledAt: now,
        cancellationReason:
          input.cancellationReason ?? "Experience cancelled by organiser.",
        updatedAt: now,
      })
      .where(
        and(
          eq(bookings.eventId, existing.id),
          inArray(bookings.status, ["confirmed", "pending", "awaiting_payment"]),
        ),
      );

    await db
      .update(tickets)
      .set({
        status: "cancelled",
        cancelledAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(tickets.eventId, existing.id),
          eq(tickets.status, "issued"),
        ),
      );

    await db
      .update(events)
      .set({
        registeredCount: 0,
        updatedAt: now,
      })
      .where(eq(events.id, existing.id));
  }

  return { id: existing.id, status: input.status };
}

export interface OrganizerProfileCompletenessDto {
  percent: number;
  missingFields: string[];
  hasAcceptedPolicy: boolean;
}

export function computeOrganizerProfileCompleteness(
  organizer: OrganizerProfileDto,
): OrganizerProfileCompletenessDto {
  const checks: Array<{ ok: boolean; label: string }> = [
    { ok: Boolean(organizer.contactName?.trim()), label: "Contact person" },
    { ok: Boolean(organizer.contactEmail?.trim()), label: "Verification email" },
    { ok: Boolean(organizer.contactPhone?.trim()), label: "Contact phone" },
    { ok: Boolean(organizer.operatingArea?.trim()), label: "Operating neighbourhoods" },
    {
      ok: Boolean(organizer.description && organizer.description.trim().length >= 20),
      label: "Organiser bio (20+ chars)",
    },
    { ok: Boolean(organizer.websiteUrl?.trim()), label: "Website or social link" },
    { ok: Boolean(organizer.policyAcceptedAt), label: "Safety & transparency policy" },
  ];

  const completed = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((completed / checks.length) * 100),
    missingFields: checks.filter((c) => !c.ok).map((c) => c.label),
    hasAcceptedPolicy: Boolean(organizer.policyAcceptedAt),
  };
}

export interface OrganizerCommandInsightsDto {
  totalListings: number;
  publishedCount: number;
  draftCount: number;
  pendingReviewCount: number;
  totalRegistrations: number;
  confirmedBookings: number;
  realConfirmedBookings: number;
  demoConfirmedBookings: number;
  cancelledBookings: number;
  checkedInCount: number;
  attendanceRatePercent: number;
  cancellationRatePercent: number;
  settledRevenueInr: number;
  revenueNote: string;
  experiencePerformance: Array<{
    eventId: string;
    title: string;
    slug: string;
    status: EventStatus;
    isDemoContent: boolean;
    capacity: number | null;
    registeredCount: number;
    checkedInCount: number;
    cancelledBookings: number;
    attendanceRatePercent: number;
  }>;
}

export async function getOrganizerCommandInsights(
  db: AppDatabase,
  organizerId: string,
): Promise<OrganizerCommandInsightsDto> {
  const orgEvents = await db
    .select()
    .from(events)
    .where(eq(events.organizerId, organizerId))
    .orderBy(desc(events.updatedAt));

  if (orgEvents.length === 0) {
    return {
      totalListings: 0,
      publishedCount: 0,
      draftCount: 0,
      pendingReviewCount: 0,
      totalRegistrations: 0,
      confirmedBookings: 0,
      realConfirmedBookings: 0,
      demoConfirmedBookings: 0,
      cancelledBookings: 0,
      checkedInCount: 0,
      attendanceRatePercent: 0,
      cancellationRatePercent: 0,
      settledRevenueInr: 0,
      revenueNote: "No listings or bookings yet.",
      experiencePerformance: [],
    };
  }

  const eventIds = orgEvents.map((e) => e.id);
  const demoEventIds = new Set(
    orgEvents.filter((e) => e.isDemoContent).map((e) => e.id),
  );

  const [orgBookings, orgTickets] = await Promise.all([
    db.select().from(bookings).where(inArray(bookings.eventId, eventIds)),
    db.select().from(tickets).where(inArray(tickets.eventId, eventIds)),
  ]);

  const confirmedBookings = orgBookings.filter((b) => b.status === "confirmed");
  const cancelledBookings = orgBookings.filter((b) => b.status === "cancelled");
  const realConfirmed = confirmedBookings.filter(
    (b) => !demoEventIds.has(b.eventId),
  ).length;
  const demoConfirmed = confirmedBookings.length - realConfirmed;

  const activeTickets = orgTickets.filter(
    (t) => t.status === "issued" || t.status === "checked_in" || t.status === "expired",
  );
  const checkedInTickets = orgTickets.filter((t) => t.status === "checked_in");

  const attendanceRatePercent =
    activeTickets.length > 0
      ? Math.round((checkedInTickets.length / activeTickets.length) * 100)
      : 0;

  const totalBookingAttempts = confirmedBookings.length + cancelledBookings.length;
  const cancellationRatePercent =
    totalBookingAttempts > 0
      ? Math.round((cancelledBookings.length / totalBookingAttempts) * 100)
      : 0;

  // Revenue only counted where an actual settled payment record exists
  const settledRevenueInr = confirmedBookings
    .filter((b) => b.paymentStatus === "paid_demo")
    .reduce((sum, b) => sum + b.totalAmountInr, 0);

  const experiencePerformance = orgEvents.map((ev) => {
    const evActiveTickets = activeTickets.filter((t) => t.eventId === ev.id);
    const evCheckedIn = checkedInTickets.filter((t) => t.eventId === ev.id);
    const evCancelled = cancelledBookings.filter((b) => b.eventId === ev.id).length;

    return {
      eventId: ev.id,
      title: ev.title,
      slug: ev.slug,
      status: ev.status,
      isDemoContent: ev.isDemoContent,
      capacity: ev.capacity,
      registeredCount: ev.registeredCount,
      checkedInCount: evCheckedIn.length,
      cancelledBookings: evCancelled,
      attendanceRatePercent:
        evActiveTickets.length > 0
          ? Math.round((evCheckedIn.length / evActiveTickets.length) * 100)
          : 0,
    };
  });

  return {
    totalListings: orgEvents.length,
    publishedCount: orgEvents.filter((e) => e.status === "published" || e.status === "full").length,
    draftCount: orgEvents.filter((e) => e.status === "draft").length,
    pendingReviewCount: orgEvents.filter((e) => e.status === "pending_review").length,
    totalRegistrations: activeTickets.length,
    confirmedBookings: confirmedBookings.length,
    realConfirmedBookings: realConfirmed,
    demoConfirmedBookings: demoConfirmed,
    cancelledBookings: cancelledBookings.length,
    checkedInCount: checkedInTickets.length,
    attendanceRatePercent,
    cancellationRatePercent,
    settledRevenueInr,
    revenueNote:
      settledRevenueInr > 0
        ? "Calculated from settled payments only."
        : "₹0 settled online revenue (events are free or settled at venue desk).",
    experiencePerformance,
  };
}
