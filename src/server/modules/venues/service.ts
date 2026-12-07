import crypto from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  lt,
  ne,
} from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import {
  cities,
  localities,
  organizers,
  userRoles,
  venueFacilities,
  venueReservations,
  venueSlotBlocks,
  venues,
  type VenueBlockReason,
  type VenueReservationSource,
  type VenueReservationStatus,
  type VerificationStatus,
} from "@/db/schema";
import { recordAuditLog } from "@/server/modules/audit/service";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import { insertNotification } from "@/server/modules/notifications/service";

export class VenueError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "VENUE_ERROR") {
    super(message);
    this.name = "VenueError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const TIME_RE = /^([01]\d|2[0-3]):(00|30)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function generateVenueRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return `DST-VN-${out}`;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 64);
}

async function ensureUniqueVenueSlug(
  db: AppDatabase,
  name: string,
): Promise<string> {
  const base = slugify(name) || "venue";
  let candidate = base;
  for (let i = 0; i < 6; i++) {
    const existing = await db
      .select({ id: venues.id })
      .from(venues)
      .where(eq(venues.slug, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
    candidate = `${base}-${crypto.randomBytes(2).toString("hex")}`;
  }
  return `${base}-${crypto.randomBytes(4).toString("hex")}`;
}

export function parseIstDateTime(dateStr: string, timeStr: string): Date {
  if (!DATE_RE.test(dateStr)) {
    throw new VenueError("Invalid date format (expected YYYY-MM-DD).", 400);
  }
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(timeStr)) {
    throw new VenueError("Invalid time format (expected HH:MM).", 400);
  }
  return new Date(`${dateStr}T${timeStr}:00+05:30`);
}

export function formatIstDate(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatIstTimeHm(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const hh = String(ist.getUTCHours()).padStart(2, "0");
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function timeToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export const venueProfileInputSchema = z.object({
  venueId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(15).max(2000),
  address: z.string().trim().min(5).max(300),
  citySlug: z.string().trim().min(1),
  localitySlug: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  contactEmail: z.string().trim().email().max(160),
  contactPhone: z.string().trim().min(8).max(30),
  amenities: z.array(z.string().trim().min(1).max(60)).max(24).default([]),
  operatingHours: z
    .object({
      open: z.string().regex(TIME_RE, "Use 30-min time format like 06:00"),
      close: z.string().regex(TIME_RE, "Use 30-min time format like 22:00"),
      days: z
        .array(z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]))
        .min(1),
      note: z.string().trim().max(200).optional(),
    })
    .refine(
      (v) => timeToMinutes(v.close) > timeToMinutes(v.open),
      "Closing time must be after opening time.",
    ),
  cancellationPolicy: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  mapUrl: z
    .string()
    .trim()
    .url()
    .optional()
    .nullable()
    .or(z.literal(""))
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const venueFacilityInputSchema = z
  .object({
    facilityId: z.string().uuid().optional(),
    venueId: z.string().uuid(),
    name: z.string().trim().min(2).max(120),
    sportOrActivity: z.string().trim().min(2).max(80),
    surfaceType: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    description: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    slotDurationMinutes: z.coerce.number().int().min(30).max(240).default(60),
    pricePerSlotInr: z.coerce.number().int().min(0).max(100000).default(0),
    capacityPerSlot: z.coerce.number().int().min(1).max(100).default(1),
    openTime: z.string().regex(TIME_RE, "Use HH:00 or HH:30 format"),
    closeTime: z.string().regex(TIME_RE, "Use HH:00 or HH:30 format"),
    isActive: z.boolean().default(true),
  })
  .refine(
    (v) => timeToMinutes(v.closeTime) > timeToMinutes(v.openTime),
    "Facility close time must be after open time.",
  );

export const venueBlockInputSchema = z
  .object({
    venueId: z.string().uuid(),
    facilityId: z.string().uuid(),
    slotDate: z.string().regex(DATE_RE),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    reason: z
      .enum(["maintenance", "temporary_closure", "walk_in_hold", "private_event"])
      .default("temporary_closure"),
    notes: z
      .string()
      .trim()
      .max(300)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (v) => timeToMinutes(v.endTime) > timeToMinutes(v.startTime),
    "Block end time must be after start time.",
  );

export const createVenueReservationInputSchema = z
  .object({
    facilityId: z.string().uuid(),
    slotDate: z.string().regex(DATE_RE),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    customerName: z.string().trim().min(2).max(100).optional(),
    customerContact: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    source: z.enum(["online", "walk_in"]).default("online"),
    notes: z
      .string()
      .trim()
      .max(300)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (v) => timeToMinutes(v.endTime) > timeToMinutes(v.startTime),
    "Reservation end time must be after start time.",
  );

export interface VenueFacilityDto {
  id: string;
  venueId: string;
  name: string;
  sportOrActivity: string;
  surfaceType: string | null;
  description: string | null;
  slotDurationMinutes: number;
  pricePerSlotInr: number;
  capacityPerSlot: number;
  openTime: string;
  closeTime: string;
  isActive: boolean;
  isDemoContent: boolean;
}

export interface FacilitySlotViewDto {
  slotDate: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  status: "available" | "reserved" | "blocked" | "past";
  priceInr: number;
  reservationRef?: string;
  customerName?: string;
  source?: VenueReservationSource;
  blockId?: string;
  blockReason?: VenueBlockReason;
  blockNotes?: string | null;
}

export interface VenueProfileDto {
  id: string;
  organizerId: string;
  ownerUserId: string;
  name: string;
  slug: string;
  description: string | null;
  address: string;
  citySlug: string;
  cityName: string;
  localitySlug: string | null;
  localityName: string | null;
  verificationStatus: VerificationStatus;
  contactEmail: string | null;
  contactPhone: string | null;
  amenities: string[];
  operatingHours: {
    open: string;
    close: string;
    days: string[];
    note?: string;
  };
  cancellationPolicy: string | null;
  mapUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  isDemoContent: boolean;
  facilities: VenueFacilityDto[];
}

export interface VenueReservationDto {
  id: string;
  reservationRef: string;
  venueId: string;
  venueName: string;
  venueSlug: string;
  facilityId: string;
  facilityName: string;
  sportOrActivity: string;
  customerName: string;
  customerContact: string | null;
  source: VenueReservationSource;
  slotDate: string;
  startAt: string;
  endAt: string;
  startTime: string;
  endTime: string;
  priceInr: number;
  paymentStatus: string;
  status: VenueReservationStatus;
  canCancel: boolean;
  cancellationReason: string | null;
  createdAt: string;
}

export interface VenueAnalyticsDto {
  totalFacilities: number;
  activeFacilities: number;
  totalConfirmedReservations: number;
  realConfirmedReservations: number;
  demoConfirmedReservations: number;
  cancelledReservations: number;
  cancellationRatePercent: number;
  walkInCount: number;
  onlineCount: number;
  next7DaysOccupancyPercent: number;
  settledRevenueInr: number;
  revenueNote: string;
  popularTimeSlots: Array<{ label: string; bookings: number }>;
}

export async function getVenueProfileById(
  db: AppDatabase,
  venueId: string,
): Promise<VenueProfileDto | null> {
  const [row] = await db
    .select({
      venue: venues,
      ownerUserId: organizers.ownerUserId,
      citySlug: cities.slug,
      cityName: cities.name,
      localitySlug: localities.slug,
      localityName: localities.name,
    })
    .from(venues)
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .innerJoin(cities, eq(venues.cityId, cities.id))
    .leftJoin(localities, eq(venues.localityId, localities.id))
    .where(eq(venues.id, venueId))
    .limit(1);

  if (!row) return null;

  const facilityRows = await db
    .select()
    .from(venueFacilities)
    .where(eq(venueFacilities.venueId, row.venue.id))
    .orderBy(asc(venueFacilities.createdAt));

  return {
    id: row.venue.id,
    organizerId: row.venue.organizerId,
    ownerUserId: row.ownerUserId,
    name: row.venue.name,
    slug: row.venue.slug,
    description: row.venue.description,
    address: row.venue.address,
    citySlug: row.citySlug,
    cityName: row.cityName,
    localitySlug: row.localitySlug,
    localityName: row.localityName,
    verificationStatus: row.venue.verificationStatus,
    contactEmail: row.venue.contactEmail,
    contactPhone: row.venue.contactPhone,
    amenities: row.venue.amenities,
    operatingHours: row.venue.operatingHours,
    cancellationPolicy: row.venue.cancellationPolicy,
    mapUrl: row.venue.mapUrl,
    latitude: row.venue.latitude,
    longitude: row.venue.longitude,
    isDemoContent: row.venue.isDemoContent,
    facilities: facilityRows.map((f) => ({
      id: f.id,
      venueId: f.venueId,
      name: f.name,
      sportOrActivity: f.sportOrActivity,
      surfaceType: f.surfaceType,
      description: f.description,
      slotDurationMinutes: f.slotDurationMinutes,
      pricePerSlotInr: f.pricePerSlotInr,
      capacityPerSlot: f.capacityPerSlot,
      openTime: f.openTime,
      closeTime: f.closeTime,
      isActive: f.isActive,
      isDemoContent: f.isDemoContent,
    })),
  };
}

export async function listVenuesForOwner(
  db: AppDatabase,
  ownerUserId: string,
): Promise<VenueProfileDto[]> {
  const owned = await db
    .select({ id: venues.id })
    .from(venues)
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .where(eq(organizers.ownerUserId, ownerUserId))
    .orderBy(asc(venues.createdAt));

  const results: VenueProfileDto[] = [];
  for (const row of owned) {
    const hydrated = await getVenueProfileById(db, row.id);
    if (hydrated) results.push(hydrated);
  }
  return results;
}

export async function upsertVenueProfile(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    rawInput: unknown;
  },
): Promise<VenueProfileDto> {
  const input = venueProfileInputSchema.parse(params.rawInput);

  const [cityRow] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(and(eq(cities.slug, input.citySlug), eq(cities.isActive, true)))
    .limit(1);

  if (!cityRow) {
    throw new VenueError("Selected city is not active.", 400);
  }

  let localityRow: { id: string; latitude: number | null; longitude: number | null } | null = null;
  if (input.localitySlug) {
    const [loc] = await db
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
        ),
      )
      .limit(1);
    if (!loc) {
      throw new VenueError("Selected locality does not belong to this city.", 400);
    }
    localityRow = loc;
  }

  const now = new Date();
  let targetVenueId = input.venueId;

  if (targetVenueId) {
    const [existing] = await db
      .select({
        id: venues.id,
        ownerUserId: organizers.ownerUserId,
      })
      .from(venues)
      .innerJoin(organizers, eq(venues.organizerId, organizers.id))
      .where(eq(venues.id, targetVenueId))
      .limit(1);

    if (!existing) {
      throw new VenueError("Venue profile not found.", 404);
    }
    if (!params.isAdmin && existing.ownerUserId !== params.actorUserId) {
      throw new VenueError("You do not have permission to edit this venue.", 403);
    }

    await db
      .update(venues)
      .set({
        name: input.name,
        description: input.description,
        address: input.address,
        cityId: cityRow.id,
        localityId: localityRow?.id ?? null,
        latitude: localityRow?.latitude ?? null,
        longitude: localityRow?.longitude ?? null,
        mapUrl: input.mapUrl,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        amenities: input.amenities,
        operatingHours: input.operatingHours,
        cancellationPolicy: input.cancellationPolicy,
        updatedAt: now,
      })
      .where(eq(venues.id, targetVenueId));

    await recordAuditLog(db, {
      actorUserId: params.actorUserId,
      action: "venue.updated",
      targetType: "venue",
      targetId: targetVenueId,
      metadata: { name: input.name },
    });
  } else {
    // Ensure organizer host record exists for this venue owner
    let [org] = await db
      .select({ id: organizers.id })
      .from(organizers)
      .where(eq(organizers.ownerUserId, params.actorUserId))
      .limit(1);

    if (!org) {
      const orgSlug = `${slugify(input.name) || "venue-host"}-${crypto.randomBytes(2).toString("hex")}`;
      const [createdOrg] = await db
        .insert(organizers)
        .values({
          ownerUserId: params.actorUserId,
          name: input.name,
          slug: orgSlug,
          organizerType: "venue",
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          cityId: cityRow.id,
          verificationStatus: "submitted",
          policyAcceptedAt: now,
          isDemoContent: false,
        })
        .returning({ id: organizers.id });
      org = createdOrg!;
    }

    const slug = await ensureUniqueVenueSlug(db, input.name);
    const [createdVenue] = await db
      .insert(venues)
      .values({
        organizerId: org.id,
        name: input.name,
        slug,
        description: input.description,
        address: input.address,
        cityId: cityRow.id,
        localityId: localityRow?.id ?? null,
        latitude: localityRow?.latitude ?? null,
        longitude: localityRow?.longitude ?? null,
        mapUrl: input.mapUrl,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        amenities: input.amenities,
        operatingHours: input.operatingHours,
        cancellationPolicy: input.cancellationPolicy,
        verificationStatus: "submitted",
        isDemoContent: false,
      })
      .returning({ id: venues.id });

    targetVenueId = createdVenue!.id;

    await db
      .insert(userRoles)
      .values({
        userId: params.actorUserId,
        role: "venue_manager",
        status: "active",
      })
      .onConflictDoNothing({ target: [userRoles.userId, userRoles.role] });

    await recordAuditLog(db, {
      actorUserId: params.actorUserId,
      action: "venue.created",
      targetType: "venue",
      targetId: targetVenueId,
      metadata: { name: input.name, verificationStatus: "submitted" },
    });

    await trackGrowthEvent(db, {
      eventName: "venue_onboarded",
      userId: params.actorUserId,
      citySlug: input.citySlug,
      entityType: "venue",
      entityId: targetVenueId,
    });
  }

  const hydrated = await getVenueProfileById(db, targetVenueId!);
  if (!hydrated) throw new VenueError("Failed to load saved venue.", 500);
  return hydrated;
}

export async function upsertVenueFacility(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    rawInput: unknown;
  },
): Promise<VenueFacilityDto> {
  const input = venueFacilityInputSchema.parse(params.rawInput);

  const [venueRow] = await db
    .select({
      id: venues.id,
      ownerUserId: organizers.ownerUserId,
    })
    .from(venues)
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .where(eq(venues.id, input.venueId))
    .limit(1);

  if (!venueRow) {
    throw new VenueError("Venue not found.", 404);
  }
  if (!params.isAdmin && venueRow.ownerUserId !== params.actorUserId) {
    throw new VenueError("You do not have permission to manage facilities here.", 403);
  }

  const now = new Date();
  let facilityId = input.facilityId;

  if (facilityId) {
    const [existing] = await db
      .select({ id: venueFacilities.id })
      .from(venueFacilities)
      .where(
        and(
          eq(venueFacilities.id, facilityId),
          eq(venueFacilities.venueId, venueRow.id),
        ),
      )
      .limit(1);

    if (!existing) {
      throw new VenueError("Facility not found under this venue.", 404);
    }

    await db
      .update(venueFacilities)
      .set({
        name: input.name,
        sportOrActivity: input.sportOrActivity,
        surfaceType: input.surfaceType,
        description: input.description,
        slotDurationMinutes: input.slotDurationMinutes,
        pricePerSlotInr: input.pricePerSlotInr,
        capacityPerSlot: input.capacityPerSlot,
        openTime: input.openTime,
        closeTime: input.closeTime,
        isActive: input.isActive,
        updatedAt: now,
      })
      .where(eq(venueFacilities.id, facilityId));
  } else {
    const [inserted] = await db
      .insert(venueFacilities)
      .values({
        venueId: venueRow.id,
        name: input.name,
        sportOrActivity: input.sportOrActivity,
        surfaceType: input.surfaceType,
        description: input.description,
        slotDurationMinutes: input.slotDurationMinutes,
        pricePerSlotInr: input.pricePerSlotInr,
        capacityPerSlot: input.capacityPerSlot,
        openTime: input.openTime,
        closeTime: input.closeTime,
        isActive: input.isActive,
        isDemoContent: false,
      })
      .returning({ id: venueFacilities.id });
    facilityId = inserted!.id;
  }

  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: input.facilityId ? "venue.facility_updated" : "venue.facility_created",
    targetType: "venue_facility",
    targetId: facilityId,
    metadata: { venueId: venueRow.id, name: input.name },
  });

  const [saved] = await db
    .select()
    .from(venueFacilities)
    .where(eq(venueFacilities.id, facilityId))
    .limit(1);

  return saved!;
}

export async function getFacilityDaySchedule(
  db: AppDatabase,
  params: {
    facilityId: string;
    slotDate: string;
    includePrivateDetails: boolean;
  },
): Promise<FacilitySlotViewDto[]> {
  if (!DATE_RE.test(params.slotDate)) {
    throw new VenueError("Invalid slot date format.", 400);
  }

  const [facility] = await db
    .select()
    .from(venueFacilities)
    .where(eq(venueFacilities.id, params.facilityId))
    .limit(1);

  if (!facility) {
    throw new VenueError("Facility not found.", 404);
  }

  const dayStart = parseIstDateTime(params.slotDate, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);

  const [activeReservations, blocks] = await Promise.all([
    db
      .select()
      .from(venueReservations)
      .where(
        and(
          eq(venueReservations.facilityId, facility.id),
          eq(venueReservations.status, "confirmed"),
          lt(venueReservations.startAt, dayEnd),
          gt(venueReservations.endAt, dayStart),
        ),
      ),
    db
      .select()
      .from(venueSlotBlocks)
      .where(
        and(
          eq(venueSlotBlocks.facilityId, facility.id),
          lt(venueSlotBlocks.startAt, dayEnd),
          gt(venueSlotBlocks.endAt, dayStart),
        ),
      ),
  ]);

  const openMin = timeToMinutes(facility.openTime);
  const closeMin = timeToMinutes(facility.closeTime);
  const step = facility.slotDurationMinutes;
  const nowMs = Date.now();
  const slots: FacilitySlotViewDto[] = [];

  for (let m = openMin; m + step <= closeMin; m += step) {
    const startH = String(Math.floor(m / 60)).padStart(2, "0");
    const startM = String(m % 60).padStart(2, "0");
    const endTotal = m + step;
    const endH = String(Math.floor(endTotal / 60)).padStart(2, "0");
    const endM = String(endTotal % 60).padStart(2, "0");

    const startTime = `${startH}:${startM}`;
    const endTime = `${endH}:${endM}`;
    const startAt = parseIstDateTime(params.slotDate, startTime);
    const endAt = parseIstDateTime(params.slotDate, endTime);

    const overlappingRes = activeReservations.find(
      (r) => r.startAt.getTime() < endAt.getTime() && r.endAt.getTime() > startAt.getTime(),
    );
    const overlappingBlock = blocks.find(
      (b) => b.startAt.getTime() < endAt.getTime() && b.endAt.getTime() > startAt.getTime(),
    );

    if (overlappingRes) {
      slots.push({
        slotDate: params.slotDate,
        startTime,
        endTime,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        status: "reserved",
        priceInr: facility.pricePerSlotInr,
        ...(params.includePrivateDetails
          ? {
              reservationRef: overlappingRes.reservationRef,
              customerName: overlappingRes.customerName,
              source: overlappingRes.source,
            }
          : {}),
      });
    } else if (overlappingBlock) {
      slots.push({
        slotDate: params.slotDate,
        startTime,
        endTime,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        status: "blocked",
        priceInr: facility.pricePerSlotInr,
        blockId: overlappingBlock.id,
        blockReason: overlappingBlock.reason,
        blockNotes: overlappingBlock.notes,
      });
    } else if (startAt.getTime() <= nowMs) {
      slots.push({
        slotDate: params.slotDate,
        startTime,
        endTime,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        status: "past",
        priceInr: facility.pricePerSlotInr,
      });
    } else {
      slots.push({
        slotDate: params.slotDate,
        startTime,
        endTime,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        status: "available",
        priceInr: facility.pricePerSlotInr,
      });
    }
  }

  return slots;
}

export async function createVenueSlotBlock(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    rawInput: unknown;
  },
): Promise<{ blockId: string }> {
  const input = venueBlockInputSchema.parse(params.rawInput);
  const startAt = parseIstDateTime(input.slotDate, input.startTime);
  const endAt = parseIstDateTime(input.slotDate, input.endTime);

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        facilityId: venueFacilities.id,
        venueId: venues.id,
        ownerUserId: organizers.ownerUserId,
      })
      .from(venueFacilities)
      .innerJoin(venues, eq(venueFacilities.venueId, venues.id))
      .innerJoin(organizers, eq(venues.organizerId, organizers.id))
      .where(
        and(
          eq(venueFacilities.id, input.facilityId),
          eq(venueFacilities.venueId, input.venueId),
        ),
      )
      .for("update")
      .limit(1);

    if (!row) {
      throw new VenueError("Facility not found.", 404);
    }
    if (!params.isAdmin && row.ownerUserId !== params.actorUserId) {
      throw new VenueError("Permission denied to block this facility.", 403);
    }

    const conflictingBookings = await tx
      .select({ reservationRef: venueReservations.reservationRef })
      .from(venueReservations)
      .where(
        and(
          eq(venueReservations.facilityId, row.facilityId),
          eq(venueReservations.status, "confirmed"),
          lt(venueReservations.startAt, endAt),
          gt(venueReservations.endAt, startAt),
        ),
      )
      .limit(1);

    if (conflictingBookings.length > 0) {
      throw new VenueError(
        `Cannot block this window because reservation ${conflictingBookings[0]!.reservationRef} overlaps it. Cancel that reservation first.`,
        409,
        "RESERVATION_CONFLICT",
      );
    }

    const [created] = await tx
      .insert(venueSlotBlocks)
      .values({
        venueId: row.venueId,
        facilityId: row.facilityId,
        startAt,
        endAt,
        reason: input.reason,
        notes: input.notes,
        createdByUserId: params.actorUserId,
      })
      .returning({ id: venueSlotBlocks.id });

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.actorUserId,
      action: "venue.slot_blocked",
      targetType: "venue_slot_block",
      targetId: created!.id,
      metadata: {
        facilityId: row.facilityId,
        reason: input.reason,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      },
    });

    return { blockId: created!.id };
  });
}

export async function deleteVenueSlotBlock(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    blockId: string;
  },
): Promise<{ deleted: true }> {
  const [blockRow] = await db
    .select({
      id: venueSlotBlocks.id,
      ownerUserId: organizers.ownerUserId,
    })
    .from(venueSlotBlocks)
    .innerJoin(venues, eq(venueSlotBlocks.venueId, venues.id))
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .where(eq(venueSlotBlocks.id, params.blockId))
    .limit(1);

  if (!blockRow) {
    throw new VenueError("Closure block not found.", 404);
  }
  if (!params.isAdmin && blockRow.ownerUserId !== params.actorUserId) {
    throw new VenueError("Permission denied to unblock this slot.", 403);
  }

  await db.delete(venueSlotBlocks).where(eq(venueSlotBlocks.id, blockRow.id));
  await recordAuditLog(db, {
    actorUserId: params.actorUserId,
    action: "venue.slot_unblocked",
    targetType: "venue_slot_block",
    targetId: blockRow.id,
  });

  return { deleted: true };
}

export async function createVenueReservation(
  db: AppDatabase,
  params: {
    actorUserId: string;
    actorDisplayName: string;
    isAdmin: boolean;
    rawInput: unknown;
  },
): Promise<{ reservationId: string; reservationRef: string }> {
  const input = createVenueReservationInputSchema.parse(params.rawInput);
  const startAt = parseIstDateTime(input.slotDate, input.startTime);
  const endAt = parseIstDateTime(input.slotDate, input.endTime);
  const now = new Date();

  if (endAt.getTime() <= now.getTime()) {
    throw new VenueError("Cannot reserve a time slot that has already ended.", 400);
  }

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        facility: venueFacilities,
        venue: venues,
        ownerUserId: organizers.ownerUserId,
      })
      .from(venueFacilities)
      .innerJoin(venues, eq(venueFacilities.venueId, venues.id))
      .innerJoin(organizers, eq(venues.organizerId, organizers.id))
      .where(eq(venueFacilities.id, input.facilityId))
      .for("update")
      .limit(1);

    if (!row) {
      throw new VenueError("Facility not found.", 404);
    }

    if (
      input.source === "walk_in" &&
      !params.isAdmin &&
      row.ownerUserId !== params.actorUserId
    ) {
      throw new VenueError(
        "Only the venue manager can record walk-in reservations.",
        403,
      );
    }

    if (!row.facility.isActive) {
      throw new VenueError(
        "This court/facility is currently paused and cannot accept bookings.",
        409,
        "FACILITY_INACTIVE",
      );
    }

    if (
      row.venue.verificationStatus === "suspended" ||
      row.venue.verificationStatus === "rejected"
    ) {
      throw new VenueError(
        "This venue is unavailable for reservations.",
        409,
        "VENUE_UNAVAILABLE",
      );
    }

    // Operating hours check for online bookings
    const startMin = timeToMinutes(input.startTime);
    const endMin = timeToMinutes(input.endTime);
    if (
      startMin < timeToMinutes(row.facility.openTime) ||
      endMin > timeToMinutes(row.facility.closeTime)
    ) {
      throw new VenueError(
        `Requested window falls outside facility operating hours (${row.facility.openTime}–${row.facility.closeTime}).`,
        400,
        "OUTSIDE_OPERATING_HOURS",
      );
    }

    // Double-booking & overlap guard
    const [overlappingRes] = await tx
      .select({ reservationRef: venueReservations.reservationRef })
      .from(venueReservations)
      .where(
        and(
          eq(venueReservations.facilityId, row.facility.id),
          eq(venueReservations.status, "confirmed"),
          lt(venueReservations.startAt, endAt),
          gt(venueReservations.endAt, startAt),
        ),
      )
      .limit(1);

    if (overlappingRes) {
      throw new VenueError(
        `This time slot conflicts with an existing reservation (${overlappingRes.reservationRef}).`,
        409,
        "SLOT_CONFLICT",
      );
    }

    const [overlappingBlock] = await tx
      .select({ reason: venueSlotBlocks.reason })
      .from(venueSlotBlocks)
      .where(
        and(
          eq(venueSlotBlocks.facilityId, row.facility.id),
          lt(venueSlotBlocks.startAt, endAt),
          gt(venueSlotBlocks.endAt, startAt),
        ),
      )
      .limit(1);

    if (overlappingBlock) {
      throw new VenueError(
        `This facility window is closed (${overlappingBlock.reason.replace("_", " ")}).`,
        409,
        "SLOT_BLOCKED",
      );
    }

    const reservationRef = generateVenueRef();
    const customerName = input.customerName ?? params.actorDisplayName;
    const priceInr = row.facility.pricePerSlotInr;
    const paymentStatus = priceInr === 0 ? "free" : "pay_at_venue";

    const [created] = await tx
      .insert(venueReservations)
      .values({
        reservationRef,
        venueId: row.venue.id,
        facilityId: row.facility.id,
        userId: input.source === "online" ? params.actorUserId : null,
        customerName,
        customerContact: input.customerContact,
        source: input.source,
        slotDate: input.slotDate,
        startAt,
        endAt,
        priceInr,
        paymentStatus,
        status: "confirmed",
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: venueReservations.id,
        reservationRef: venueReservations.reservationRef,
      });

    await insertNotification(tx, {
      recipientUserId: row.ownerUserId,
      audience: "venue",
      type: "venue_reservation_confirmed",
      title: `Slot reserved · ${row.facility.name}`,
      message: `${customerName} reserved ${input.slotDate} ${input.startTime}–${input.endTime} (${input.source.replace("_", "-")}).`,
      eventTitle: `${row.venue.name} — ${row.facility.name}`,
      bookingRef: reservationRef,
      ticketCount: 1,
      statusLabel: "Confirmed Slot",
      actionUrl: "/venue",
    });

    if (input.source === "online") {
      await insertNotification(tx, {
        recipientUserId: params.actorUserId,
        audience: "attendee",
        type: "venue_reservation_confirmed",
        title: `Facility slot confirmed · ${row.facility.name}`,
        message: `Your slot ${input.slotDate} (${input.startTime}–${input.endTime} IST) at ${row.venue.name} is confirmed (${reservationRef}).`,
        eventTitle: `${row.venue.name} — ${row.facility.name}`,
        bookingRef: reservationRef,
        ticketCount: 1,
        statusLabel: "Slot Confirmed",
        actionUrl: "/bookings",
      });
    }

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.actorUserId,
      action: "venue.reservation_created",
      targetType: "venue_reservation",
      targetId: created!.id,
      metadata: {
        reservationRef,
        facilityId: row.facility.id,
        source: input.source,
      },
    });

    return {
      reservationId: created!.id,
      reservationRef: created!.reservationRef,
    };
  });
}

export async function cancelVenueReservation(
  db: AppDatabase,
  params: {
    actorUserId: string;
    isAdmin: boolean;
    reservationId: string;
    reason?: string | null;
  },
): Promise<{ reservationId: string; status: "cancelled" }> {
  const now = new Date();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        reservation: venueReservations,
        venueName: venues.name,
        facilityName: venueFacilities.name,
        ownerUserId: organizers.ownerUserId,
      })
      .from(venueReservations)
      .innerJoin(venues, eq(venueReservations.venueId, venues.id))
      .innerJoin(venueFacilities, eq(venueReservations.facilityId, venueFacilities.id))
      .innerJoin(organizers, eq(venues.organizerId, organizers.id))
      .where(eq(venueReservations.id, params.reservationId))
      .for("update")
      .limit(1);

    if (!row) {
      throw new VenueError("Reservation not found.", 404);
    }

    const isOwner = row.ownerUserId === params.actorUserId;
    const isBooker = row.reservation.userId === params.actorUserId;
    if (!params.isAdmin && !isOwner && !isBooker) {
      throw new VenueError("Permission denied to cancel this reservation.", 403);
    }

    if (row.reservation.status === "cancelled") {
      throw new VenueError("Reservation is already cancelled.", 409);
    }

    if (row.reservation.endAt.getTime() <= now.getTime()) {
      throw new VenueError("Cannot cancel a slot reservation after it ended.", 409);
    }

    const reasonText =
      params.reason?.trim() ||
      (isOwner && !isBooker ? "Cancelled by venue manager" : "Cancelled by customer");

    await tx
      .update(venueReservations)
      .set({
        status: "cancelled",
        cancelledAt: now,
        cancellationReason: reasonText,
        updatedAt: now,
      })
      .where(eq(venueReservations.id, row.reservation.id));

    await insertNotification(tx, {
      recipientUserId: row.ownerUserId,
      audience: "venue",
      type: "venue_reservation_cancelled",
      title: `Slot released · ${row.facilityName}`,
      message: `Reservation ${row.reservation.reservationRef} (${row.reservation.slotDate}) was cancelled. Slot is open again.`,
      eventTitle: `${row.venueName} — ${row.facilityName}`,
      bookingRef: row.reservation.reservationRef,
      ticketCount: 1,
      statusLabel: "Cancelled",
      actionUrl: "/venue",
    });

    if (row.reservation.userId) {
      await insertNotification(tx, {
        recipientUserId: row.reservation.userId,
        audience: "attendee",
        type: "venue_reservation_cancelled",
        title: `Facility booking cancelled · ${row.facilityName}`,
        message: `Reservation ${row.reservation.reservationRef} at ${row.venueName} has been cancelled (${reasonText}).`,
        eventTitle: `${row.venueName} — ${row.facilityName}`,
        bookingRef: row.reservation.reservationRef,
        ticketCount: 1,
        statusLabel: "Cancelled",
        actionUrl: "/bookings",
      });
    }

    await recordAuditLog(tx as unknown as AppDatabase, {
      actorUserId: params.actorUserId,
      action: "venue.reservation_cancelled",
      targetType: "venue_reservation",
      targetId: row.reservation.id,
      metadata: { reason: reasonText },
    });

    return { reservationId: row.reservation.id, status: "cancelled" };
  });
}

export async function listVenueReservationsForOwner(
  db: AppDatabase,
  venueIds: string[],
): Promise<VenueReservationDto[]> {
  if (venueIds.length === 0) return [];

  const rows = await db
    .select({
      res: venueReservations,
      venueName: venues.name,
      venueSlug: venues.slug,
      facilityName: venueFacilities.name,
      sportOrActivity: venueFacilities.sportOrActivity,
    })
    .from(venueReservations)
    .innerJoin(venues, eq(venueReservations.venueId, venues.id))
    .innerJoin(venueFacilities, eq(venueReservations.facilityId, venueFacilities.id))
    .where(inArray(venueReservations.venueId, venueIds))
    .orderBy(desc(venueReservations.startAt))
    .limit(80);

  const nowMs = Date.now();
  return rows.map((r) => ({
    id: r.res.id,
    reservationRef: r.res.reservationRef,
    venueId: r.res.venueId,
    venueName: r.venueName,
    venueSlug: r.venueSlug,
    facilityId: r.res.facilityId,
    facilityName: r.facilityName,
    sportOrActivity: r.sportOrActivity,
    customerName: r.res.customerName,
    customerContact: r.res.customerContact,
    source: r.res.source,
    slotDate: r.res.slotDate,
    startAt: r.res.startAt.toISOString(),
    endAt: r.res.endAt.toISOString(),
    startTime: formatIstTimeHm(r.res.startAt),
    endTime: formatIstTimeHm(r.res.endAt),
    priceInr: r.res.priceInr,
    paymentStatus: r.res.paymentStatus,
    status: r.res.status,
    canCancel: r.res.status === "confirmed" && r.res.endAt.getTime() > nowMs,
    cancellationReason: r.res.cancellationReason,
    createdAt: r.res.createdAt.toISOString(),
  }));
}

export async function listVenueReservationsForUser(
  db: AppDatabase,
  userId: string,
): Promise<VenueReservationDto[]> {
  const rows = await db
    .select({
      res: venueReservations,
      venueName: venues.name,
      venueSlug: venues.slug,
      facilityName: venueFacilities.name,
      sportOrActivity: venueFacilities.sportOrActivity,
    })
    .from(venueReservations)
    .innerJoin(venues, eq(venueReservations.venueId, venues.id))
    .innerJoin(venueFacilities, eq(venueReservations.facilityId, venueFacilities.id))
    .where(eq(venueReservations.userId, userId))
    .orderBy(desc(venueReservations.startAt))
    .limit(50);

  const nowMs = Date.now();
  return rows.map((r) => ({
    id: r.res.id,
    reservationRef: r.res.reservationRef,
    venueId: r.res.venueId,
    venueName: r.venueName,
    venueSlug: r.venueSlug,
    facilityId: r.res.facilityId,
    facilityName: r.facilityName,
    sportOrActivity: r.sportOrActivity,
    customerName: r.res.customerName,
    customerContact: r.res.customerContact,
    source: r.res.source,
    slotDate: r.res.slotDate,
    startAt: r.res.startAt.toISOString(),
    endAt: r.res.endAt.toISOString(),
    startTime: formatIstTimeHm(r.res.startAt),
    endTime: formatIstTimeHm(r.res.endAt),
    priceInr: r.res.priceInr,
    paymentStatus: r.res.paymentStatus,
    status: r.res.status,
    canCancel: r.res.status === "confirmed" && r.res.endAt.getTime() > nowMs,
    cancellationReason: r.res.cancellationReason,
    createdAt: r.res.createdAt.toISOString(),
  }));
}

export async function getVenueAnalytics(
  db: AppDatabase,
  venueIds: string[],
): Promise<VenueAnalyticsDto> {
  if (venueIds.length === 0) {
    return {
      totalFacilities: 0,
      activeFacilities: 0,
      totalConfirmedReservations: 0,
      realConfirmedReservations: 0,
      demoConfirmedReservations: 0,
      cancelledReservations: 0,
      cancellationRatePercent: 0,
      walkInCount: 0,
      onlineCount: 0,
      next7DaysOccupancyPercent: 0,
      settledRevenueInr: 0,
      revenueNote: "No settled online payments recorded.",
      popularTimeSlots: [],
    };
  }

  const [facilities, allRes, venueRows] = await Promise.all([
    db
      .select()
      .from(venueFacilities)
      .where(inArray(venueFacilities.venueId, venueIds)),
    db
      .select()
      .from(venueReservations)
      .where(inArray(venueReservations.venueId, venueIds)),
    db
      .select({ id: venues.id, isDemoContent: venues.isDemoContent })
      .from(venues)
      .where(inArray(venues.id, venueIds)),
  ]);

  const demoVenueIds = new Set(
    venueRows.filter((v) => v.isDemoContent).map((v) => v.id),
  );

  const confirmed = allRes.filter((r) => r.status === "confirmed" || r.status === "completed");
  const cancelled = allRes.filter((r) => r.status === "cancelled");
  const realConfirmed = confirmed.filter((r) => !demoVenueIds.has(r.venueId)).length;
  const demoConfirmed = confirmed.length - realConfirmed;

  const totalDenominator = confirmed.length + cancelled.length;
  const cancellationRatePercent =
    totalDenominator > 0
      ? Math.round((cancelled.length / totalDenominator) * 100)
      : 0;

  // Next 7 days slot capacity calculation from active facilities
  const activeFacilities = facilities.filter((f) => f.isActive);
  let totalWeeklySlots = 0;
  for (const f of activeFacilities) {
    const mins = Math.max(0, timeToMinutes(f.closeTime) - timeToMinutes(f.openTime));
    const slotsPerDay = Math.floor(mins / f.slotDurationMinutes);
    totalWeeklySlots += slotsPerDay * 7;
  }

  const now = new Date();
  const plus7d = new Date(now.getTime() + 7 * 24 * 60 * 60_000);
  const upcomingConfirmed = confirmed.filter(
    (r) => r.startAt.getTime() >= now.getTime() && r.startAt.getTime() <= plus7d.getTime(),
  );
  const next7DaysOccupancyPercent =
    totalWeeklySlots > 0
      ? Math.min(100, Math.round((upcomingConfirmed.length / totalWeeklySlots) * 100))
      : 0;

  // Revenue: only sum confirmed bookings with actual settled paymentStatus
  const settledRevenueInr = confirmed
    .filter((r) => r.paymentStatus === "paid_demo")
    .reduce((sum, r) => sum + r.priceInr, 0);

  const slotCounts = new Map<string, number>();
  for (const r of confirmed) {
    const label = `${formatIstTimeHm(r.startAt)} IST`;
    slotCounts.set(label, (slotCounts.get(label) ?? 0) + 1);
  }
  const popularTimeSlots = [...slotCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, bookings]) => ({ label, bookings }));

  return {
    totalFacilities: facilities.length,
    activeFacilities: activeFacilities.length,
    totalConfirmedReservations: confirmed.length,
    realConfirmedReservations: realConfirmed,
    demoConfirmedReservations: demoConfirmed,
    cancelledReservations: cancelled.length,
    cancellationRatePercent,
    walkInCount: confirmed.filter((r) => r.source === "walk_in").length,
    onlineCount: confirmed.filter((r) => r.source === "online").length,
    next7DaysOccupancyPercent,
    settledRevenueInr,
    revenueNote:
      settledRevenueInr > 0
        ? "Calculated strictly from settled online payments."
        : "₹0 settled online revenue (reservations are currently free or pay-at-venue).",
    popularTimeSlots,
  };
}

export async function listPublicVenues(
  db: AppDatabase,
  options: { citySlug: string; allowDemoContent?: boolean },
): Promise<VenueProfileDto[]> {
  const rows = await db
    .select({ id: venues.id })
    .from(venues)
    .innerJoin(cities, eq(venues.cityId, cities.id))
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .where(
      and(
        eq(cities.slug, options.citySlug),
        eq(venues.verificationStatus, "verified"),
        ne(organizers.verificationStatus, "suspended"),
        ...(options.allowDemoContent === false
          ? [eq(venues.isDemoContent, false)]
          : []),
      ),
    )
    .orderBy(asc(venues.createdAt));

  const results: VenueProfileDto[] = [];
  for (const r of rows) {
    const hydrated = await getVenueProfileById(db, r.id);
    if (hydrated && hydrated.facilities.some((f) => f.isActive)) {
      results.push(hydrated);
    }
  }
  return results;
}

export async function getPublicVenueBySlug(
  db: AppDatabase,
  slug: string,
  options: { allowDemoContent?: boolean } = {},
): Promise<VenueProfileDto | null> {
  const [row] = await db
    .select({
      id: venues.id,
      verificationStatus: venues.verificationStatus,
      isDemoContent: venues.isDemoContent,
      organizerVerification: organizers.verificationStatus,
    })
    .from(venues)
    .innerJoin(organizers, eq(venues.organizerId, organizers.id))
    .where(eq(venues.slug, slug))
    .limit(1);

  if (
    !row ||
    row.verificationStatus === "suspended" ||
    row.verificationStatus === "rejected" ||
    row.organizerVerification === "suspended"
  ) {
    return null;
  }

  if (options.allowDemoContent === false && row.isDemoContent) {
    return null;
  }

  return getVenueProfileById(db, row.id);
}
