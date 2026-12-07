import { and, asc, eq, gte, ilike, inArray, lte, ne, or } from "drizzle-orm";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  categories,
  cities,
  eventMedia,
  events,
  localities,
  organizers,
} from "@/db/schema";
import {
  computeDistanceKm,
  deriveEventAvailability,
  resolveDateFilterRange,
} from "./availability";
import type {
  DiscoverySearchParams,
  HomeFeedSections,
  PublicCategoryRef,
  PublicEventCardDto,
  PublicEventDetailDto,
} from "./types";

const PUBLIC_LISTING_STATUSES = ["published", "full"] as const;
const PUBLIC_DETAIL_STATUSES = [
  "published",
  "full",
  "cancelled",
  "completed",
] as const;

export interface DiscoveryQueryOptions {
  allowDemoContent?: boolean;
  now?: Date;
}

function resolveAllowDemoContent(override?: boolean): boolean {
  if (typeof override === "boolean") {
    return override;
  }
  const env = getServerEnv();
  return env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production";
}

async function buildCategoryMap(
  db: AppDatabase,
): Promise<Map<string, PublicCategoryRef & { parentId: string | null }>> {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      accentToken: categories.accentToken,
      iconName: categories.iconName,
      parentId: categories.parentId,
    })
    .from(categories)
    .where(eq(categories.isActive, true));

  return new Map(rows.map((r) => [r.id, r]));
}

export async function searchPublishedEvents(
  db: AppDatabase,
  params: DiscoverySearchParams = {},
  savedEventIds: Set<string> = new Set(),
  options: DiscoveryQueryOptions = {},
): Promise<{
  events: PublicEventCardDto[];
  total: number;
  nearestApplied: boolean;
}> {
  const allowDemo = resolveAllowDemoContent(options.allowDemoContent);
  const now = options.now ?? new Date();
  const categoryMap = await buildCategoryMap(db);

  const conditions = [
    inArray(events.status, [...PUBLIC_LISTING_STATUSES]),
    ne(organizers.verificationStatus, "suspended"),
  ];

  if (!allowDemo) {
    conditions.push(eq(events.isDemoContent, false));
  }

  // City scoping (defaults to active default city if provided/found)
  let targetCityId: string | null = null;
  if (params.citySlug) {
    const [cityRow] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(and(eq(cities.slug, params.citySlug), eq(cities.isActive, true)))
      .limit(1);
    if (cityRow) {
      targetCityId = cityRow.id;
      conditions.push(eq(events.cityId, cityRow.id));
    }
  }

  let referenceCoords: { latitude: number; longitude: number } | null = null;
  if (params.localitySlug) {
    const locConditions = [
      eq(localities.slug, params.localitySlug),
      eq(localities.isActive, true),
    ];
    if (targetCityId) {
      locConditions.push(eq(localities.cityId, targetCityId));
    }
    const [locRow] = await db
      .select({
        id: localities.id,
        latitude: localities.latitude,
        longitude: localities.longitude,
      })
      .from(localities)
      .where(and(...locConditions))
      .limit(1);

    if (locRow) {
      if (locRow.latitude !== null && locRow.longitude !== null) {
        referenceCoords = {
          latitude: locRow.latitude,
          longitude: locRow.longitude,
        };
      }
      // Only hard-filter by locality when not sorting by nearest across the whole city
      if (params.sort !== "nearest") {
        conditions.push(eq(events.localityId, locRow.id));
      }
    }
  }

  // Category / subcategory filtering
  if (params.categorySlug) {
    const matchedCategory = Array.from(categoryMap.values()).find(
      (c) => c.slug === params.categorySlug,
    );
    if (!matchedCategory) {
      return { events: [], total: 0, nearestApplied: false };
    }
    const catFilter = or(
      eq(events.categoryId, matchedCategory.id),
      eq(events.subcategoryId, matchedCategory.id),
    );
    if (catFilter) {
      conditions.push(catFilter);
    }
  }

  // Keyword search across title, summary, venueName, or organiser name
  const queryText = params.q?.trim();
  if (queryText) {
    const pattern = `%${queryText}%`;
    const searchFilter = or(
      ilike(events.title, pattern),
      ilike(events.summary, pattern),
      ilike(events.venueName, pattern),
      ilike(organizers.name, pattern),
    );
    if (searchFilter) {
      conditions.push(searchFilter);
    }
  }

  // Date range / preset filtering (IST-aware)
  const dateRange = resolveDateFilterRange(
    params.datePreset,
    params.dateFrom,
    params.dateTo,
    now,
  );
  if (dateRange) {
    conditions.push(gte(events.startAt, dateRange.start));
    conditions.push(lte(events.startAt, dateRange.end));
  }

  // Price filtering
  if (params.priceMode === "free") {
    conditions.push(eq(events.priceMode, "free"));
  } else if (params.priceMode === "paid") {
    conditions.push(eq(events.priceMode, "paid"));
  }

  if (typeof params.minPrice === "number") {
    conditions.push(gte(events.priceAmountInr, params.minPrice));
  }
  if (typeof params.maxPrice === "number") {
    conditions.push(lte(events.priceAmountInr, params.maxPrice));
  }

  // Indoor / outdoor filter
  if (params.indoorOutdoor === "indoor" || params.indoorOutdoor === "outdoor") {
    conditions.push(eq(events.indoorOutdoor, params.indoorOutdoor));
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
    .from(events)
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .where(and(...conditions))
    .orderBy(asc(events.startAt));

  type EnrichedRow = {
    dto: PublicEventCardDto;
    latitude: number | null;
    longitude: number | null;
    registeredCount: number;
  };

  let mapped: EnrichedRow[] = rows.flatMap((row) => {
    const cat = categoryMap.get(row.event.categoryId);
    if (!cat) return [];

    const sub = row.event.subcategoryId
      ? categoryMap.get(row.event.subcategoryId) ?? null
      : null;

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
      now,
    );

    if (params.availableOnly && !availability.canBook) {
      return [];
    }

    const dto: PublicEventCardDto = {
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
      availability,
      category: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        accentToken: cat.accentToken,
        iconName: cat.iconName,
      },
      subcategory: sub
        ? {
            id: sub.id,
            name: sub.name,
            slug: sub.slug,
            accentToken: sub.accentToken,
            iconName: sub.iconName,
          }
        : null,
      organizer: {
        id: row.event.organizerId,
        name: row.organizerName,
        slug: row.organizerSlug,
        verificationStatus: row.organizerVerification,
        isVerified: row.organizerVerification === "verified",
      },
      posterUrl: row.event.posterUrl,
      isDemoContent: row.event.isDemoContent,
      isSaved: savedEventIds.has(row.event.id),
    };

    return [
      {
        dto,
        latitude: row.event.latitude,
        longitude: row.event.longitude,
        registeredCount: row.event.registeredCount,
      },
    ];
  });

  let nearestApplied = false;
  const sortMode = params.sort ?? "recommended";

  if (sortMode === "price_asc") {
    mapped = mapped.sort((a, b) => {
      const priceValue = (item: PublicEventCardDto) => {
        if (item.priceMode === "free") return 0;
        if (item.priceMode === "enquiry" || item.priceAmountInr === null) {
          return Number.MAX_SAFE_INTEGER;
        }
        return item.priceAmountInr;
      };
      const diff = priceValue(a.dto) - priceValue(b.dto);
      if (diff !== 0) return diff;
      return a.dto.startAt.localeCompare(b.dto.startAt);
    });
  } else if (sortMode === "nearest" && referenceCoords) {
    nearestApplied = true;
    const coords = referenceCoords;
    mapped = mapped.sort((a, b) => {
      const distA =
        a.latitude !== null && a.longitude !== null
          ? computeDistanceKm(coords.latitude, coords.longitude, a.latitude, a.longitude)
          : Number.MAX_SAFE_INTEGER;
      const distB =
        b.latitude !== null && b.longitude !== null
          ? computeDistanceKm(coords.latitude, coords.longitude, b.latitude, b.longitude)
          : Number.MAX_SAFE_INTEGER;
      if (Math.abs(distA - distB) > 0.05) {
        return distA - distB;
      }
      return a.dto.startAt.localeCompare(b.dto.startAt);
    });
  } else if (sortMode === "popular") {
    mapped = mapped.sort((a, b) => {
      const score = (row: EnrichedRow) =>
        row.registeredCount * 3 +
        (row.dto.availability.canBook ? 2 : 0) +
        (row.dto.organizer.isVerified ? 1 : 0);
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return a.dto.startAt.localeCompare(b.dto.startAt);
    });
  } else if (sortMode === "recommended") {
    mapped = mapped.sort((a, b) => {
      // Verified organisers & bookable listings ranked cleanly before full/unverified, then soonest
      const score = (row: EnrichedRow) =>
        (row.dto.availability.canBook ? 2 : 0) +
        (row.dto.organizer.isVerified ? 1 : 0) +
        Math.min(2, Math.floor(row.registeredCount / 2));
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return a.dto.startAt.localeCompare(b.dto.startAt);
    });
  }

  const total = mapped.length;
  const offset = Math.max(0, params.offset ?? 0);
  const limit = Math.min(100, Math.max(1, params.limit ?? 40));

  return {
    events: mapped.slice(offset, offset + limit).map((m) => m.dto),
    total,
    nearestApplied,
  };
}

export async function getHomeFeedSections(
  db: AppDatabase,
  input: {
    citySlug: string;
    localitySlug?: string | null;
    savedEventIds?: Set<string>;
  },
  options: DiscoveryQueryOptions = {},
): Promise<HomeFeedSections> {
  const now = options.now ?? new Date();
  const savedIds = input.savedEventIds ?? new Set<string>();

  const { events: cityEvents } = await searchPublishedEvents(
    db,
    {
      citySlug: input.citySlug,
      sort: "soonest",
      limit: 80,
    },
    savedIds,
    options,
  );

  const todayRange = resolveDateFilterRange("today", null, null, now);
  const weekendRange = resolveDateFilterRange("weekend", null, null, now);

  const inRange = (iso: string, range: { start: Date; end: Date } | null) => {
    if (!range) return false;
    const t = new Date(iso).getTime();
    return t >= range.start.getTime() && t <= range.end.getTime();
  };

  const happeningToday = cityEvents
    .filter((e) => inRange(e.startAt, todayRange))
    .slice(0, 6);

  const thisWeekend = cityEvents
    .filter((e) => inRange(e.startAt, weekendRange))
    .slice(0, 6);

  const { events: popularEvents } = await searchPublishedEvents(
    db,
    {
      citySlug: input.citySlug,
      sort: "popular",
      limit: 6,
    },
    savedIds,
    options,
  );

  let nearYou: PublicEventCardDto[] = [];
  if (input.localitySlug) {
    const { events: nearbySorted } = await searchPublishedEvents(
      db,
      {
        citySlug: input.citySlug,
        localitySlug: input.localitySlug,
        sort: "nearest",
        limit: 12,
      },
      savedIds,
      options,
    );
    const exactFirst = [
      ...nearbySorted.filter((e) => e.localitySlug === input.localitySlug),
      ...nearbySorted.filter((e) => e.localitySlug !== input.localitySlug),
    ];
    nearYou = exactFirst.slice(0, 6);
  }

  const sportsAndTurfs = cityEvents
    .filter((e) => e.category.slug === "sports")
    .slice(0, 6);

  const musicAndNightlife = cityEvents
    .filter((e) =>
      ["music-live", "karaoke-open-mic", "parties-nightlife"].includes(
        e.category.slug,
      ),
    )
    .slice(0, 6);

  const communityAndOutdoor = cityEvents
    .filter((e) =>
      [
        "meetups-community",
        "drives-outdoor",
        "culture-festivals",
        "workshops-learning",
      ].includes(e.category.slug),
    )
    .slice(0, 6);

  const freeEvents = cityEvents
    .filter((e) => e.priceMode === "free")
    .slice(0, 6);

  const popular = popularEvents;

  const localityCounts: Record<string, number> = {};
  for (const ev of cityEvents) {
    if (ev.localitySlug) {
      localityCounts[ev.localitySlug] = (localityCounts[ev.localitySlug] ?? 0) + 1;
    }
  }

  return {
    happeningToday,
    thisWeekend,
    nearYou,
    popular,
    sportsAndTurfs,
    musicAndNightlife,
    communityAndOutdoor,
    freeEvents,
    localityCounts,
  };
}

export async function getEventBySlug(
  db: AppDatabase,
  slug: string,
  savedEventIds: Set<string> = new Set(),
  options: DiscoveryQueryOptions = {},
): Promise<PublicEventDetailDto | null> {
  const allowDemo = resolveAllowDemoContent(options.allowDemoContent);
  const now = options.now ?? new Date();
  const categoryMap = await buildCategoryMap(db);

  const conditions = [
    eq(events.slug, slug),
    inArray(events.status, [...PUBLIC_DETAIL_STATUSES]),
    ne(organizers.verificationStatus, "suspended"),
  ];
  if (!allowDemo) {
    conditions.push(eq(events.isDemoContent, false));
  }

  const [row] = await db
    .select({
      event: events,
      organizerName: organizers.name,
      organizerSlug: organizers.slug,
      organizerDescription: organizers.description,
      organizerType: organizers.organizerType,
      organizerVerification: organizers.verificationStatus,
      cityName: cities.name,
      citySlug: cities.slug,
      localityName: localities.name,
      localitySlug: localities.slug,
    })
    .from(events)
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .innerJoin(cities, eq(events.cityId, cities.id))
    .leftJoin(localities, eq(events.localityId, localities.id))
    .where(and(...conditions))
    .limit(1);

  if (!row) {
    return null;
  }

  const cat = categoryMap.get(row.event.categoryId);
  if (!cat) {
    return null;
  }

  const sub = row.event.subcategoryId
    ? categoryMap.get(row.event.subcategoryId) ?? null
    : null;

  const mediaRows = await db
    .select({
      id: eventMedia.id,
      storagePath: eventMedia.storagePath,
      altText: eventMedia.altText,
      mediaType: eventMedia.mediaType,
    })
    .from(eventMedia)
    .where(eq(eventMedia.eventId, row.event.id))
    .orderBy(asc(eventMedia.sortOrder));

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
    now,
  );

  return {
    id: row.event.id,
    slug: row.event.slug,
    title: row.event.title,
    summary: row.event.summary,
    description: row.event.description,
    eventType: row.event.eventType,
    status: row.event.status,
    startAt: row.event.startAt.toISOString(),
    endAt: row.event.endAt.toISOString(),
    timezone: row.event.timezone,
    venueName: row.event.venueName,
    address: row.event.address,
    cityName: row.cityName,
    citySlug: row.citySlug,
    localityName: row.localityName,
    localitySlug: row.localitySlug,
    latitude: row.event.latitude,
    longitude: row.event.longitude,
    mapUrl: row.event.mapUrl,
    indoorOutdoor: row.event.indoorOutdoor,
    priceMode: row.event.priceMode,
    priceAmountInr: row.event.priceAmountInr,
    feeNotes: row.event.feeNotes,
    capacity: row.event.capacityReliable ? row.event.capacity : null,
    capacityReliable: row.event.capacityReliable,
    availabilityMode: row.event.availabilityMode,
    availability,
    registrationOpenAt: row.event.registrationOpenAt
      ? row.event.registrationOpenAt.toISOString()
      : null,
    registrationCloseAt: row.event.registrationCloseAt
      ? row.event.registrationCloseAt.toISOString()
      : null,
    ageRestriction: row.event.ageRestriction,
    eligibilityNotes: row.event.eligibilityNotes,
    includedItems: row.event.includedItems,
    whatToBring: row.event.whatToBring,
    rulesAndSafety: row.event.rulesAndSafety,
    accessibilityDetails: row.event.accessibilityDetails,
    cancellationPolicy: row.event.cancellationPolicy,
    cancellationReason: row.event.cancellationReason,
    supportContact: row.event.supportContact,
    category: {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      accentToken: cat.accentToken,
      iconName: cat.iconName,
    },
    subcategory: sub
      ? {
          id: sub.id,
          name: sub.name,
          slug: sub.slug,
          accentToken: sub.accentToken,
          iconName: sub.iconName,
        }
      : null,
    organizer: {
      id: row.event.organizerId,
      name: row.organizerName,
      slug: row.organizerSlug,
      verificationStatus: row.organizerVerification,
      isVerified: row.organizerVerification === "verified",
    },
    organizerDescription: row.organizerDescription,
    organizerType: row.organizerType,
    posterUrl: row.event.posterUrl,
    media: mediaRows,
    isDemoContent: row.event.isDemoContent,
    isSaved: savedEventIds.has(row.event.id),
  };
}

export async function getRelatedEvents(
  db: AppDatabase,
  input: {
    excludeEventId: string;
    citySlug: string;
    categorySlug: string;
    localitySlug?: string | null;
    savedEventIds?: Set<string>;
    limit?: number;
  },
  options: DiscoveryQueryOptions = {},
): Promise<PublicEventCardDto[]> {
  const limit = input.limit ?? 3;
  const savedIds = input.savedEventIds ?? new Set<string>();

  const { events: cityEvents } = await searchPublishedEvents(
    db,
    {
      citySlug: input.citySlug,
      sort: "recommended",
      limit: 24,
    },
    savedIds,
    options,
  );

  const candidates = cityEvents.filter((e) => e.id !== input.excludeEventId);
  const scored = candidates
    .map((event) => {
      let score = 0;
      if (event.category.slug === input.categorySlug) score += 4;
      if (input.localitySlug && event.localitySlug === input.localitySlug) score += 2;
      if (event.availability.canBook) score += 1;
      return { event, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((item) => item.event);
}

export interface SearchSuggestionResult {
  events: Array<{
    title: string;
    slug: string;
    venueName: string;
    localityName: string | null;
  }>;
  categories: Array<{ name: string; slug: string }>;
  localities: Array<{ name: string; slug: string }>;
}

/**
 * Real-data search typeahead suggestions derived strictly from live published listings,
 * active categories, and configured neighbourhoods in the target city.
 */
export async function getSearchSuggestions(
  db: AppDatabase,
  params: {
    citySlug: string;
    q: string;
    allowDemoContent?: boolean;
  },
): Promise<SearchSuggestionResult> {
  const queryText = params.q.trim();
  const allowDemo = resolveAllowDemoContent(params.allowDemoContent);
  if (queryText.length < 2) {
    return { events: [], categories: [], localities: [] };
  }

  const pattern = `%${queryText}%`;
  const [cityRow] = await db
    .select({ id: cities.id })
    .from(cities)
    .where(and(eq(cities.slug, params.citySlug), eq(cities.isActive, true)))
    .limit(1);

  const eventConds = [
    inArray(events.status, [...PUBLIC_LISTING_STATUSES]),
    ne(organizers.verificationStatus, "suspended"),
  ];
  if (!allowDemo) eventConds.push(eq(events.isDemoContent, false));
  if (cityRow) eventConds.push(eq(events.cityId, cityRow.id));

  const searchOr = or(
    ilike(events.title, pattern),
    ilike(events.venueName, pattern),
    ilike(events.summary, pattern),
  );
  if (searchOr) eventConds.push(searchOr);

  const [evRows, catRows, locRows] = await Promise.all([
    db
      .select({
        title: events.title,
        slug: events.slug,
        venueName: events.venueName,
        localityName: localities.name,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .leftJoin(localities, eq(events.localityId, localities.id))
      .where(and(...eventConds))
      .orderBy(asc(events.startAt))
      .limit(5),
    db
      .select({ name: categories.name, slug: categories.slug })
      .from(categories)
      .where(and(eq(categories.isActive, true), ilike(categories.name, pattern)))
      .orderBy(asc(categories.sortOrder))
      .limit(4),
    cityRow
      ? db
          .select({ name: localities.name, slug: localities.slug })
          .from(localities)
          .where(
            and(
              eq(localities.cityId, cityRow.id),
              eq(localities.isActive, true),
              ilike(localities.name, pattern),
            ),
          )
          .orderBy(asc(localities.sortOrder))
          .limit(4)
      : Promise.resolve([]),
  ]);

  return {
    events: evRows,
    categories: catRows,
    localities: locRows,
  };
}
