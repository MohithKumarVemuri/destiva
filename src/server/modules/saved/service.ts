import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  categories,
  cities,
  events,
  localities,
  organizers,
  savedItems,
} from "@/db/schema";
import { deriveEventAvailability } from "@/server/modules/discovery/availability";
import { trackGrowthEvent } from "@/server/modules/growth/analytics";
import type {
  PublicCategoryRef,
  PublicEventCardDto,
} from "@/server/modules/discovery/types";

export class SavedItemError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "SavedItemError";
    this.statusCode = statusCode;
  }
}

export const toggleSavedItemSchema = z.object({
  itemType: z.enum(["event", "venue"]).default("event"),
  itemId: z.string().uuid("Invalid item identifier."),
});

const PUBLIC_SAVEABLE_STATUSES = [
  "published",
  "full",
  "cancelled",
  "completed",
] as const;

export async function getSavedEventIdsForUser(
  db: AppDatabase,
  userId: string | null | undefined,
): Promise<Set<string>> {
  if (!userId) {
    return new Set();
  }

  const rows = await db
    .select({ itemId: savedItems.itemId })
    .from(savedItems)
    .where(
      and(eq(savedItems.userId, userId), eq(savedItems.itemType, "event")),
    );

  return new Set(rows.map((r) => r.itemId));
}

export async function toggleSavedEvent(
  db: AppDatabase,
  input: {
    userId: string;
    itemId: string;
    allowDemoContent?: boolean;
  },
): Promise<{ saved: boolean; itemId: string }> {
  const env = getServerEnv();
  const allowDemo =
    input.allowDemoContent ??
    (env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production");

  const conditions = [
    eq(events.id, input.itemId),
    inArray(events.status, [...PUBLIC_SAVEABLE_STATUSES]),
  ];
  if (!allowDemo) {
    conditions.push(eq(events.isDemoContent, false));
  }

  const [targetEvent] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(...conditions))
    .limit(1);

  if (!targetEvent) {
    throw new SavedItemError("Event listing not found.", 404);
  }

  const [existing] = await db
    .select({ id: savedItems.id })
    .from(savedItems)
    .where(
      and(
        eq(savedItems.userId, input.userId),
        eq(savedItems.itemType, "event"),
        eq(savedItems.itemId, input.itemId),
      ),
    )
    .limit(1);

  if (existing) {
    await db.delete(savedItems).where(eq(savedItems.id, existing.id));
    return { saved: false, itemId: input.itemId };
  }

  await db.insert(savedItems).values({
    userId: input.userId,
    itemType: "event",
    itemId: input.itemId,
  });

  await trackGrowthEvent(db, {
    eventName: "event_saved",
    userId: input.userId,
    entityType: "event",
    entityId: input.itemId,
  });

  return { saved: true, itemId: input.itemId };
}

export async function getSavedEventsForUser(
  db: AppDatabase,
  userId: string,
  options: { allowDemoContent?: boolean; now?: Date } = {},
): Promise<PublicEventCardDto[]> {
  const env = getServerEnv();
  const allowDemo =
    options.allowDemoContent ??
    (env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production");
  const now = options.now ?? new Date();

  const catRows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      accentToken: categories.accentToken,
      iconName: categories.iconName,
    })
    .from(categories);
  const categoryMap = new Map<string, PublicCategoryRef>(
    catRows.map((c) => [c.id, c]),
  );

  const conditions = [
    eq(savedItems.userId, userId),
    eq(savedItems.itemType, "event"),
    inArray(events.status, [...PUBLIC_SAVEABLE_STATUSES]),
  ];
  if (!allowDemo) {
    conditions.push(eq(events.isDemoContent, false));
  }

  const rows = await db
    .select({
      event: events,
      organizerName: organizers.name,
      organizerSlug: organizers.slug,
      organizerVerification: organizers.verificationStatus,
      cityName: cities.name,
      citySlug: cities.slug,
      localityName: localities.name,
      localitySlug: localities.slug,
    })
    .from(savedItems)
    .innerJoin(events, eq(savedItems.itemId, events.id))
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .where(and(...conditions))
    .orderBy(desc(savedItems.createdAt));

  return rows.flatMap((row) => {
    const cat = categoryMap.get(row.event.categoryId);
    if (!cat) return [];

    const sub = row.event.subcategoryId
      ? categoryMap.get(row.event.subcategoryId) ?? null
      : null;

    return [
      {
        id: row.event.id,
        slug: row.event.slug,
        title: row.event.title,
        summary: row.event.summary,
        eventType: row.event.eventType,
        status: row.event.status,
        startAt: row.event.startAt.toISOString(),
        endAt: row.event.endAt.toISOString(),
        timezone: row.event.timezone,
        venueName: row.event.venueName,
        cityName: row.cityName,
        citySlug: row.citySlug,
        localityName: row.localityName,
        localitySlug: row.localitySlug,
        indoorOutdoor: row.event.indoorOutdoor,
        priceMode: row.event.priceMode,
        priceAmountInr: row.event.priceAmountInr,
        availability: deriveEventAvailability(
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
          now,
        ),
        category: cat,
        subcategory: sub,
        organizer: {
          id: row.event.organizerId,
          name: row.organizerName,
          slug: row.organizerSlug,
          verificationStatus: row.organizerVerification,
          isVerified: row.organizerVerification === "verified",
        },
        posterUrl: row.event.posterUrl,
        isDemoContent: row.event.isDemoContent,
        isSaved: true,
      },
    ];
  });
}
