import { eq, inArray, sql } from "drizzle-orm";
import { getServerEnv } from "@/config/env";
import type { AppDatabase } from "@/db";
import {
  categories,
  cities,
  eventMedia,
  events,
  localities,
  organizers,
  profiles,
  userRoles,
  users,
  venueFacilities,
  venues,
  type AppRole,
  type AvailabilityMode,
  type CategoryAccent,
  type EventStatus,
  type EventType,
  type IndoorOutdoorMode,
  type PriceMode,
} from "@/db/schema";
import { hashPassword } from "@/server/modules/auth/password";

export const DEMO_ACCOUNT_PASSWORD = "DemoPass!2026";

const VIJAYAWADA_LOCALITIES = [
  { name: "Benz Circle", slug: "benz-circle", latitude: 16.4998, longitude: 80.6545, sortOrder: 1 },
  { name: "MG Road", slug: "mg-road", latitude: 16.5062, longitude: 80.648, sortOrder: 2 },
  { name: "Moghalrajpuram", slug: "moghalrajpuram", latitude: 16.5037, longitude: 80.6401, sortOrder: 3 },
  { name: "Patamata", slug: "patamata", latitude: 16.4945, longitude: 80.6656, sortOrder: 4 },
  { name: "Governorpet", slug: "governorpet", latitude: 16.5125, longitude: 80.6305, sortOrder: 5 },
  { name: "Kanuru", slug: "kanuru", latitude: 16.4893, longitude: 80.6928, sortOrder: 6 },
  { name: "Labbipet", slug: "labbipet", latitude: 16.5015, longitude: 80.6455, sortOrder: 7 },
  { name: "Bhavanipuram", slug: "bhavanipuram", latitude: 16.5262, longitude: 80.6012, sortOrder: 8 },
  { name: "Poranki", slug: "poranki", latitude: 16.4743, longitude: 80.7069, sortOrder: 9 },
  { name: "Tadepalli", slug: "tadepalli", latitude: 16.4667, longitude: 80.6, sortOrder: 10 },
  { name: "Auto Nagar", slug: "auto-nagar", latitude: 16.4922, longitude: 80.6778, sortOrder: 11 },
  { name: "Gunadala", slug: "gunadala", latitude: 16.5205, longitude: 80.6642, sortOrder: 12 },
  { name: "Ramavarappadu", slug: "ramavarappadu", latitude: 16.5219, longitude: 80.6763, sortOrder: 13 },
  { name: "Enikepadu", slug: "enikepadu", latitude: 16.5192, longitude: 80.7032, sortOrder: 14 },
  { name: "Currency Nagar", slug: "currency-nagar", latitude: 16.5162, longitude: 80.6675, sortOrder: 15 },
  { name: "Ajit Singh Nagar", slug: "ajit-singh-nagar", latitude: 16.5356, longitude: 80.6401, sortOrder: 16 },
  { name: "Satyanarayanapuram", slug: "satyanarayanapuram", latitude: 16.5256, longitude: 80.6311, sortOrder: 17 },
  { name: "One Town", slug: "one-town", latitude: 16.5131, longitude: 80.6122, sortOrder: 18 },
  { name: "Kothapet", slug: "kothapet", latitude: 16.5186, longitude: 80.6194, sortOrder: 19 },
  { name: "Suryaraopet", slug: "suryaraopet", latitude: 16.5096, longitude: 80.6368, sortOrder: 20 },
  { name: "Vidyadharapuram", slug: "vidyadharapuram", latitude: 16.5262, longitude: 80.5985, sortOrder: 21 },
] as const;

const EXPANSION_CITY_LOCALITIES: Record<
  string,
  ReadonlyArray<{ name: string; slug: string; latitude: number; longitude: number; sortOrder: number }>
> = {
  guntur: [
    { name: "Brodipet", slug: "brodipet", latitude: 16.3067, longitude: 80.4365, sortOrder: 1 },
    { name: "Lakshmipuram", slug: "lakshmipuram", latitude: 16.3095, longitude: 80.4281, sortOrder: 2 },
    { name: "Arundelpet", slug: "arundelpet", latitude: 16.3042, longitude: 80.4408, sortOrder: 3 },
  ],
  visakhapatnam: [
    { name: "MVP Colony", slug: "mvp-colony", latitude: 17.7413, longitude: 83.3348, sortOrder: 1 },
    { name: "RK Beach Road", slug: "rk-beach-road", latitude: 17.7142, longitude: 83.3237, sortOrder: 2 },
    { name: "Madhurawada", slug: "madhurawada", latitude: 17.8235, longitude: 83.3489, sortOrder: 3 },
    { name: "Dwaraka Nagar", slug: "dwaraka-nagar", latitude: 17.7289, longitude: 83.3082, sortOrder: 4 },
  ],
  hyderabad: [
    { name: "Jubilee Hills", slug: "jubilee-hills", latitude: 17.4326, longitude: 78.4071, sortOrder: 1 },
    { name: "Banjara Hills", slug: "banjara-hills", latitude: 17.4156, longitude: 78.4347, sortOrder: 2 },
    { name: "Hitec City", slug: "hitec-city", latitude: 17.4435, longitude: 78.3772, sortOrder: 3 },
    { name: "Gachibowli", slug: "gachibowli", latitude: 17.4401, longitude: 78.3489, sortOrder: 4 },
    { name: "Kondapur", slug: "kondapur", latitude: 17.4622, longitude: 78.3568, sortOrder: 5 },
  ],
};

interface SeedCategoryDef {
  name: string;
  slug: string;
  description: string;
  accentToken: CategoryAccent;
  iconName: string;
  sortOrder: number;
  children?: Array<{
    name: string;
    slug: string;
    description: string;
    iconName: string;
    sortOrder: number;
  }>;
}

const CORE_CATEGORIES: SeedCategoryDef[] = [
  {
    name: "Sports",
    slug: "sports",
    description: "Turfs, courts, coaching sessions, and local tournaments.",
    accentToken: "forest",
    iconName: "trophy",
    sortOrder: 1,
    children: [
      { name: "Cricket", slug: "sports-cricket", description: "Box cricket and cricket turfs", iconName: "circle-dot", sortOrder: 1 },
      { name: "Badminton", slug: "sports-badminton", description: "Indoor & synthetic badminton courts", iconName: "feather", sortOrder: 2 },
      { name: "Pickleball", slug: "sports-pickleball", description: "Pickleball courts and open play", iconName: "disc", sortOrder: 3 },
      { name: "Football", slug: "sports-football", description: "5-a-side, 7-a-side and turf matches", iconName: "shield", sortOrder: 4 },
      { name: "Basketball", slug: "sports-basketball", description: "Half-court and full-court runs", iconName: "circle", sortOrder: 5 },
      { name: "Tennis", slug: "sports-tennis", description: "Clay and hard court tennis", iconName: "target", sortOrder: 6 },
      { name: "Running / Cycling", slug: "sports-running-cycling", description: "Morning runs and group rides", iconName: "bike", sortOrder: 7 },
      { name: "Other sports", slug: "sports-other", description: "Table tennis, swimming, skating & more", iconName: "activity", sortOrder: 8 },
    ],
  },
  {
    name: "Music & Live",
    slug: "music-live",
    description: "Concerts, acoustic sets, indie bands, and live performances.",
    accentToken: "amber",
    iconName: "music",
    sortOrder: 2,
  },
  {
    name: "Karaoke & Open Mic",
    slug: "karaoke-open-mic",
    description: "Sing-alongs, poetry slams, stand-up open mics, and jam nights.",
    accentToken: "amber",
    iconName: "mic",
    sortOrder: 3,
  },
  {
    name: "Parties & Nightlife",
    slug: "parties-nightlife",
    description: "DJ nights, social mixers, and curated weekend gatherings.",
    accentToken: "amber",
    iconName: "sparkles",
    sortOrder: 4,
  },
  {
    name: "Meetups & Community",
    slug: "meetups-community",
    description: "Board game nights, book clubs, founder circles, and hobby groups.",
    accentToken: "teal",
    iconName: "users",
    sortOrder: 5,
  },
  {
    name: "Drives & Outdoor",
    slug: "drives-outdoor",
    description: "Bike rides, car drives, heritage walks, and weekend treks.",
    accentToken: "teal",
    iconName: "compass",
    sortOrder: 6,
  },
  {
    name: "Food & Pop-ups",
    slug: "food-pop-ups",
    description: "Tasting tables, supper clubs, coffee tastings, and street pop-ups.",
    accentToken: "terracotta",
    iconName: "utensils",
    sortOrder: 7,
  },
  {
    name: "Culture & Festivals",
    slug: "culture-festivals",
    description: "Telugu cultural evenings, classical arts, theatre, and local fests.",
    accentToken: "terracotta",
    iconName: "landmark",
    sortOrder: 8,
  },
  {
    name: "Workshops & Learning",
    slug: "workshops-learning",
    description: "Pottery, photography, coding, cooking, and hands-on classes.",
    accentToken: "indigo",
    iconName: "book-open",
    sortOrder: 9,
  },
  {
    name: "Family & Kids",
    slug: "family-kids",
    description: "Weekend storytelling, art camps, and family-friendly outings.",
    accentToken: "teal",
    iconName: "smile",
    sortOrder: 10,
  },
  {
    name: "Other",
    slug: "other",
    description: "Verified local activities outside standard categories.",
    accentToken: "neutral",
    iconName: "grid",
    sortOrder: 11,
  },
];

export interface DemoAccountSpec {
  email: string;
  displayName: string;
  roles: AppRole[];
  roleLabel: string;
}

export const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    email: "attendee.demo@destiva.local",
    displayName: "Ananya (Demo Attendee)",
    roles: ["attendee"],
    roleLabel: "Attendee",
  },
  {
    email: "organiser.demo@destiva.local",
    displayName: "Krishna (Demo Organiser)",
    roles: ["attendee", "organiser"],
    roleLabel: "Organiser",
  },
  {
    email: "venue.demo@destiva.local",
    displayName: "Ravi (Demo Venue Manager)",
    roles: ["attendee", "venue_manager"],
    roleLabel: "Venue Manager",
  },
  {
    email: "admin.demo@destiva.local",
    displayName: "Meera (Demo Admin)",
    roles: ["attendee", "admin"],
    roleLabel: "Admin",
  },
];

export interface SeedOptions {
  includeDemoUsers?: boolean;
  includeDemoContent?: boolean;
}

/**
 * Computes a UTC Date corresponding to a local time in Asia/Kolkata (+05:30)
 * relative to the current date, so seeded demo listings populate Today / Tomorrow / Weekend.
 */
function istOffsetDate(daysFromToday: number, hour24: number, minute = 0): Date {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const nowIst = new Date(Date.now() + istOffsetMs);
  const year = nowIst.getUTCFullYear();
  const month = nowIst.getUTCMonth();
  const day = nowIst.getUTCDate() + daysFromToday;
  const utcMs = Date.UTC(year, month, day, hour24, minute, 0, 0) - istOffsetMs;
  return new Date(utcMs);
}

/**
 * Returns the day offset (0..6) to the upcoming Saturday in Asia/Kolkata.
 * If today is Saturday (6), returns 0; if Sunday (0), returns 0 (uses today for weekend).
 */
function upcomingWeekendOffset(): { saturdayOffset: number; sundayOffset: number } {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const nowIst = new Date(Date.now() + istOffsetMs);
  const dayOfWeek = nowIst.getUTCDay(); // 0 = Sun, 6 = Sat
  if (dayOfWeek === 6) {
    return { saturdayOffset: 0, sundayOffset: 1 };
  }
  if (dayOfWeek === 0) {
    return { saturdayOffset: 6, sundayOffset: 0 };
  }
  const saturdayOffset = 6 - dayOfWeek;
  return { saturdayOffset, sundayOffset: saturdayOffset + 1 };
}

export async function seedDatabase(
  db: AppDatabase,
  options: SeedOptions = {},
): Promise<{
  citiesSeeded: number;
  localitiesSeeded: number;
  categoriesSeeded: number;
  demoUsersSeeded: number;
  demoEventsSeeded: number;
}> {
  const env = getServerEnv();
  const shouldSeedDemoUsers =
    options.includeDemoUsers ??
    (env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production");
  const shouldSeedDemoContent =
    options.includeDemoContent ?? shouldSeedDemoUsers;

  // 1. Seed Cities (Vijayawada active + AP/Telangana expansion cities inactive)
  const citySeeds = [
    {
      name: "Vijayawada",
      state: "Andhra Pradesh",
      country: "India",
      slug: "vijayawada",
      timezone: "Asia/Kolkata",
      isActive: true,
      isDefault: true,
    },
    {
      name: "Guntur",
      state: "Andhra Pradesh",
      country: "India",
      slug: "guntur",
      timezone: "Asia/Kolkata",
      isActive: false,
      isDefault: false,
    },
    {
      name: "Visakhapatnam",
      state: "Andhra Pradesh",
      country: "India",
      slug: "visakhapatnam",
      timezone: "Asia/Kolkata",
      isActive: false,
      isDefault: false,
    },
    {
      name: "Hyderabad",
      state: "Telangana",
      country: "India",
      slug: "hyderabad",
      timezone: "Asia/Kolkata",
      isActive: false,
      isDefault: false,
    },
    {
      name: "Tirupati",
      state: "Andhra Pradesh",
      country: "India",
      slug: "tirupati",
      timezone: "Asia/Kolkata",
      isActive: false,
      isDefault: false,
    },
  ];

  for (const city of citySeeds) {
    await db
      .insert(cities)
      .values(city)
      .onConflictDoNothing({ target: cities.slug });
  }

  const [vijayawada] = await db
    .select()
    .from(cities)
    .where(eq(cities.slug, "vijayawada"))
    .limit(1);

  let localitiesSeeded = 0;
  if (vijayawada) {
    for (const loc of VIJAYAWADA_LOCALITIES) {
      await db
        .insert(localities)
        .values({
          cityId: vijayawada.id,
          name: loc.name,
          slug: loc.slug,
          latitude: loc.latitude,
          longitude: loc.longitude,
          isActive: true,
          sortOrder: loc.sortOrder,
        })
        .onConflictDoNothing({
          target: [localities.cityId, localities.slug],
        });
      localitiesSeeded += 1;
    }
  }

  for (const [citySlug, expansionLocs] of Object.entries(EXPANSION_CITY_LOCALITIES)) {
    const [expCity] = await db
      .select({ id: cities.id })
      .from(cities)
      .where(eq(cities.slug, citySlug))
      .limit(1);
    if (!expCity) continue;

    for (const loc of expansionLocs) {
      await db
        .insert(localities)
        .values({
          cityId: expCity.id,
          name: loc.name,
          slug: loc.slug,
          latitude: loc.latitude,
          longitude: loc.longitude,
          isActive: true,
          sortOrder: loc.sortOrder,
        })
        .onConflictDoNothing({
          target: [localities.cityId, localities.slug],
        });
    }
  }

  // 2. Seed Categories & Sports Subcategories
  let categoriesSeeded = 0;
  for (const cat of CORE_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        parentId: null,
        accentToken: cat.accentToken,
        iconName: cat.iconName,
        isActive: true,
        sortOrder: cat.sortOrder,
      })
      .onConflictDoNothing({ target: categories.slug });
    categoriesSeeded += 1;

    if (cat.children && cat.children.length > 0) {
      const [parentRow] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.slug, cat.slug))
        .limit(1);

      if (parentRow) {
        for (const sub of cat.children) {
          await db
            .insert(categories)
            .values({
              name: sub.name,
              slug: sub.slug,
              description: sub.description,
              parentId: parentRow.id,
              accentToken: cat.accentToken,
              iconName: sub.iconName,
              isActive: true,
              sortOrder: sub.sortOrder,
            })
            .onConflictDoNothing({ target: categories.slug });
          categoriesSeeded += 1;
        }
      }
    }
  }

  // 3. Seed Clearly Labelled Development Demo Users
  let demoUsersSeeded = 0;
  if (shouldSeedDemoUsers) {
    const [benzCircle] = vijayawada
      ? await db
        .select({ id: localities.id })
        .from(localities)
        .where(eq(localities.slug, "benz-circle"))
        .limit(1)
      : [];

    const demoPasswordHash = await hashPassword(DEMO_ACCOUNT_PASSWORD);

    for (const demo of DEMO_ACCOUNTS) {
      let existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, demo.email))
        .limit(1);

      if (existing.length === 0) {
        const legacyEmail = demo.email.replace("@destiva.local", "@avero.local");
        const legacy = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, legacyEmail))
          .limit(1);
        if (legacy[0]) {
          await db
            .update(users)
            .set({ email: demo.email })
            .where(eq(users.id, legacy[0].id));
          existing = legacy;
        }
      }

      let userId = existing[0]?.id;

      if (!userId) {
        const [inserted] = await db
          .insert(users)
          .values({
            email: demo.email,
            passwordHash: demoPasswordHash,
            emailVerified: true,
            isDemoAccount: true,
            isActive: true,
          })
          .returning({ id: users.id });
        userId = inserted.id;

        await db
          .insert(profiles)
          .values({
            userId,
            displayName: demo.displayName,
            cityId: vijayawada?.id ?? null,
            localityId: benzCircle?.id ?? null,
            preferredLanguage: "en",
            preferences: { notificationsEmail: false },
          })
          .onConflictDoNothing({ target: profiles.userId });
      }

      for (const role of demo.roles) {
        await db
          .insert(userRoles)
          .values({
            userId,
            role,
            status: "active",
          })
          .onConflictDoNothing({
            target: [userRoles.userId, userRoles.role],
          });
      }
      demoUsersSeeded += 1;
    }
  }

  // 4. Seed Clearly Labelled Sample / Demo Organisers, Venues & Events (Dev Only)
  let demoEventsSeeded = 0;
  if (shouldSeedDemoContent && vijayawada) {
    // Ensure demo organiser & venue owner users exist if demo content was requested standalone
    let [organiserUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "organiser.demo@destiva.local"))
      .limit(1);

    let [venueUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "venue.demo@destiva.local"))
      .limit(1);

    if (!organiserUser || !venueUser) {
      const demoPasswordHash = await hashPassword(DEMO_ACCOUNT_PASSWORD);
      if (!organiserUser) {
        const [inserted] = await db
          .insert(users)
          .values({
            email: "organiser.demo@destiva.local",
            passwordHash: demoPasswordHash,
            emailVerified: true,
            isDemoAccount: true,
            isActive: true,
          })
          .onConflictDoNothing({ target: users.email })
          .returning({ id: users.id });
        organiserUser = inserted;
      }
      if (!venueUser) {
        const [inserted] = await db
          .insert(users)
          .values({
            email: "venue.demo@destiva.local",
            passwordHash: demoPasswordHash,
            emailVerified: true,
            isDemoAccount: true,
            isActive: true,
          })
          .onConflictDoNothing({ target: users.email })
          .returning({ id: users.id });
        venueUser = inserted;
      }
    }

    if (organiserUser && venueUser) {
      const orgSeeds = [
        {
          ownerUserId: venueUser.id,
          name: "Krishna Turf & Courts Collective (Sample)",
          slug: "demo-krishna-turf-collective",
          description:
            "Sample sports facility collective managing floodlit cricket turfs and indoor badminton courts across Vijayawada.",
          organizerType: "venue",
          cityId: vijayawada.id,
          operatingArea: "Benz Circle & Patamata",
          verificationStatus: "verified" as const,
          isDemoContent: true,
        },
        {
          ownerUserId: organiserUser.id,
          name: "Bezawada Evening Guild (Sample)",
          slug: "demo-bezawada-evening-guild",
          description:
            "Sample community host organising karaoke nights, board game socials, cycling rides, and local workshops.",
          organizerType: "community",
          cityId: vijayawada.id,
          operatingArea: "MG Road & Labbipet",
          verificationStatus: "verified" as const,
          isDemoContent: true,
        },
        {
          ownerUserId: organiserUser.id,
          name: "Amaravati Cultural Circle (Sample)",
          slug: "demo-amaravati-cultural-circle",
          description:
            "Sample arts and heritage collective curating classical dance, acoustic sessions, and Telugu storytelling evenings.",
          organizerType: "cultural",
          cityId: vijayawada.id,
          operatingArea: "Governorpet & Bhavanipuram",
          verificationStatus: "submitted" as const,
          isDemoContent: true,
        },
      ];

      for (const org of orgSeeds) {
        await db
          .insert(organizers)
          .values(org)
          .onConflictDoNothing({ target: organizers.slug });
      }

      const orgRows = await db
        .select({ id: organizers.id, slug: organizers.slug })
        .from(organizers)
        .where(
          inArray(
            organizers.slug,
            orgSeeds.map((o) => o.slug),
          ),
        );
      const orgBySlug = new Map(orgRows.map((o) => [o.slug, o.id]));

      const localityRows = await db
        .select({
          id: localities.id,
          slug: localities.slug,
          latitude: localities.latitude,
          longitude: localities.longitude,
        })
        .from(localities)
        .where(eq(localities.cityId, vijayawada.id));
      const locBySlug = new Map(localityRows.map((l) => [l.slug, l]));

      const categoryRows = await db
        .select({ id: categories.id, slug: categories.slug })
        .from(categories);
      const catBySlug = new Map(categoryRows.map((c) => [c.slug, c.id]));

      const turfOrgId = orgBySlug.get("demo-krishna-turf-collective");
      const guildOrgId = orgBySlug.get("demo-bezawada-evening-guild");
      const cultureOrgId = orgBySlug.get("demo-amaravati-cultural-circle");

      if (turfOrgId && guildOrgId && cultureOrgId) {
        const venueSeeds = [
          {
            organizerId: turfOrgId,
            name: "Benz Circle Box Turf Arena (Sample)",
            slug: "demo-benz-circle-box-turf",
            description: "Sample multi-pitch floodlit box cricket and pickleball facility near Benz Circle.",
            address: "Plot 14, Service Road, Benz Circle, Vijayawada 520010",
            cityId: vijayawada.id,
            localityId: locBySlug.get("benz-circle")?.id ?? null,
            latitude: 16.4998,
            longitude: 80.6545,
            verificationStatus: "verified" as const,
            amenities: ["Floodlights", "Drinking water", "Parking", "Washrooms"],
            isDemoContent: true,
          },
          {
            organizerId: turfOrgId,
            name: "Patamata Smash Badminton Hall (Sample)",
            slug: "demo-patamata-smash-hall",
            description: "Sample 4-court wooden-synthetic indoor badminton venue.",
            address: "2nd Cross, Gurunanak Colony, Patamata, Vijayawada 520008",
            cityId: vijayawada.id,
            localityId: locBySlug.get("patamata")?.id ?? null,
            latitude: 16.4945,
            longitude: 80.6656,
            verificationStatus: "verified" as const,
            amenities: ["Indoor wooden courts", "Racket rental", "Locker cubbies"],
            isDemoContent: true,
          },
          {
            organizerId: guildOrgId,
            name: "Labbipet Courtyard Studio (Sample)",
            slug: "demo-labbipet-courtyard-studio",
            description: "Sample acoustic room and community workshop space off MG Road.",
            address: "40-5-19, Tikkle Road, Labbipet, Vijayawada 520010",
            cityId: vijayawada.id,
            localityId: locBySlug.get("labbipet")?.id ?? null,
            latitude: 16.5015,
            longitude: 80.6455,
            verificationStatus: "verified" as const,
            amenities: ["Seating", "Sound system", "Air conditioning"],
            isDemoContent: true,
          },
        ];

        for (const v of venueSeeds) {
          await db
            .insert(venues)
            .values(v)
            .onConflictDoNothing({ target: venues.slug });
        }

        const venueRows = await db
          .select({ id: venues.id, slug: venues.slug })
          .from(venues)
          .where(
            inArray(
              venues.slug,
              venueSeeds.map((v) => v.slug),
            ),
          );
        const venueBySlug = new Map(venueRows.map((v) => [v.slug, v.id]));

        // Seed idempotent sample facilities for demo venues (never overwrite user edits)
        const turfVenueId = venueBySlug.get("demo-benz-circle-box-turf");
        const smashVenueId = venueBySlug.get("demo-patamata-smash-hall");
        if (turfVenueId) {
          const existingTurfFacilities = await db
            .select({ id: venueFacilities.id })
            .from(venueFacilities)
            .where(eq(venueFacilities.venueId, turfVenueId))
            .limit(1);
          if (existingTurfFacilities.length === 0) {
            await db.insert(venueFacilities).values([
              {
                venueId: turfVenueId,
                name: "Floodlit Box Turf Pitch A (Sample)",
                sportOrActivity: "Box Cricket",
                surfaceType: "FIFA-grade artificial turf",
                description: "7v7 floodlit box cricket pitch with netting and boundary markings.",
                slotDurationMinutes: 60,
                pricePerSlotInr: 1200,
                capacityPerSlot: 16,
                openTime: "06:00",
                closeTime: "23:00",
                isActive: true,
                isDemoContent: true,
              },
              {
                venueId: turfVenueId,
                name: "Floodlit Pickleball Court 1 (Sample)",
                sportOrActivity: "Pickleball",
                surfaceType: "Cushioned acrylic hard court",
                description: "Regulation outdoor court with LED stadium lighting.",
                slotDurationMinutes: 60,
                pricePerSlotInr: 600,
                capacityPerSlot: 4,
                openTime: "06:00",
                closeTime: "22:00",
                isActive: true,
                isDemoContent: true,
              },
            ]);
          }
        }
        if (smashVenueId) {
          const existingSmashFacilities = await db
            .select({ id: venueFacilities.id })
            .from(venueFacilities)
            .where(eq(venueFacilities.venueId, smashVenueId))
            .limit(1);
          if (existingSmashFacilities.length === 0) {
            await db.insert(venueFacilities).values([
              {
                venueId: smashVenueId,
                name: "Indoor Synthetic Court 1 (Sample)",
                sportOrActivity: "Badminton",
                surfaceType: "Wooden sprung + Yonex synthetic mat",
                description: "Glare-free indoor badminton court for singles and doubles play.",
                slotDurationMinutes: 60,
                pricePerSlotInr: 500,
                capacityPerSlot: 4,
                openTime: "06:00",
                closeTime: "22:00",
                isActive: true,
                isDemoContent: true,
              },
            ]);
          }
        }

        const { saturdayOffset, sundayOffset } = upcomingWeekendOffset();
        const now = new Date();

        interface DemoEventSeed {
          organizerId: string;
          title: string;
          slug: string;
          summary: string;
          description: string;
          categorySlug: string;
          subcategorySlug?: string;
          eventType: EventType;
          status: EventStatus;
          startAt: Date;
          endAt: Date;
          venueSlug?: string;
          venueName: string;
          address: string;
          localitySlug: string;
          indoorOutdoor: IndoorOutdoorMode;
          priceMode: PriceMode;
          priceAmountInr: number | null;
          feeNotes?: string;
          capacity: number | null;
          registeredCount: number;
          capacityReliable: boolean;
          availabilityMode: AvailabilityMode;
          ageRestriction?: string;
          eligibilityNotes?: string;
          includedItems?: string;
          whatToBring?: string;
          rulesAndSafety?: string;
          accessibilityDetails?: string;
          cancellationPolicy?: string;
          cancellationReason?: string;
          supportContact: string;
          posterUrl: string;
        }

        const eventSeeds: DemoEventSeed[] = [
          {
            organizerId: turfOrgId,
            title: "Floodlit Box Cricket Night — 7v7 Turf Session",
            slug: "demo-floodlit-box-cricket-benz-circle",
            summary:
              "Evening floodlit box cricket session at Benz Circle turf. Join as a solo player or pair and get matched into balanced 7v7 teams.",
            description:
              "Sample event demonstrating sports turf discovery in Vijayawada. Includes 90 minutes of floodlit box cricket under tournament-grade LEDs, soft-tennis balls, stumps, and chilled drinking water.",
            categorySlug: "sports",
            subcategorySlug: "sports-cricket",
            eventType: "sports_slot",
            status: "published",
            startAt: istOffsetDate(0, 19, 30),
            endAt: istOffsetDate(0, 21, 0),
            venueSlug: "demo-benz-circle-box-turf",
            venueName: "Benz Circle Box Turf Arena",
            address: "Plot 14, Service Road, Benz Circle, Vijayawada 520010",
            localitySlug: "benz-circle",
            indoorOutdoor: "outdoor",
            priceMode: "paid",
            priceAmountInr: 800,
            feeNotes: "Per-player share for 90 minutes under floodlights; no hidden taxes.",
            capacity: 14,
            registeredCount: 12,
            capacityReliable: true,
            availabilityMode: "instant",
            ageRestriction: "16+ years",
            eligibilityNotes: "Open to recreational and intermediate players.",
            includedItems: "Turf access, stumps, tennis balls, drinking water",
            whatToBring: "Non-marking turf shoes or trainers, personal bat if preferred",
            rulesAndSafety: "Metal studs are strictly prohibited on artificial turf.",
            accessibilityDetails: "Step-free ground entrance and parking bay nearby.",
            cancellationPolicy: "Free cancellation up to 6 hours before kick-off.",
            supportContact: "sports-help@destiva.in",
            posterUrl: "/demo-posters/box-cricket-turf.jpg",
          },
          {
            organizerId: guildOrgId,
            title: "Acoustic Karaoke & Open Mic Night off MG Road",
            slug: "demo-acoustic-karaoke-mg-road",
            summary:
              "Friendly mid-week sing-along, acoustic covers, and Telugu/English open mic slots in an intimate Labbipet studio.",
            description:
              "Sample event for Music & Karaoke discovery. Performers can sign up at the venue 20 minutes before doors open, or come along purely to listen and sing with the crowd.",
            categorySlug: "karaoke-open-mic",
            eventType: "one_time",
            status: "published",
            startAt: istOffsetDate(0, 20, 0),
            endAt: istOffsetDate(0, 22, 30),
            venueSlug: "demo-labbipet-courtyard-studio",
            venueName: "Labbipet Courtyard Studio",
            address: "40-5-19, Tikkle Road, Labbipet, Vijayawada 520010",
            localitySlug: "labbipet",
            indoorOutdoor: "indoor",
            priceMode: "free",
            priceAmountInr: 0,
            feeNotes: "Free entry with registration; optional café counter on-site.",
            capacity: 45,
            registeredCount: 21,
            capacityReliable: true,
            availabilityMode: "instant",
            ageRestriction: "18+ recommended",
            includedItems: "Stage mic, backing tracks, acoustic guitar plug-in",
            whatToBring: "Your song list or instrument if performing",
            rulesAndSafety: "Respectful audience etiquette; 5 minutes max per open mic slot.",
            accessibilityDetails: "Ground floor courtyard with ramp access.",
            cancellationPolicy: "Please release your free spot if plans change.",
            supportContact: "events-help@destiva.in",
            posterUrl: "/demo-posters/karaoke-open-mic.jpg",
          },
          {
            organizerId: turfOrgId,
            title: "Morning Open Badminton Social — Intermediate Courts",
            slug: "demo-morning-badminton-patamata",
            summary:
              "Rotated doubles games across 3 synthetic courts in Patamata. Shuttles provided; balanced rotation for 90 minutes.",
            description:
              "Sample indoor badminton session designed for regular local players who want structured doubles rotations without needing to book a full group of four.",
            categorySlug: "sports",
            subcategorySlug: "sports-badminton",
            eventType: "meetup",
            status: "published",
            startAt: istOffsetDate(1, 7, 0),
            endAt: istOffsetDate(1, 8, 30),
            venueSlug: "demo-patamata-smash-hall",
            venueName: "Patamata Smash Badminton Hall",
            address: "2nd Cross, Gurunanak Colony, Patamata, Vijayawada 520008",
            localitySlug: "patamata",
            indoorOutdoor: "indoor",
            priceMode: "paid",
            priceAmountInr: 250,
            feeNotes: "Includes court fee and feather/nylon shuttles.",
            capacity: 16,
            registeredCount: 7,
            capacityReliable: true,
            availabilityMode: "instant",
            ageRestriction: "15+ years",
            includedItems: "Court reservation and shared shuttles",
            whatToBring: "Badminton racket and non-marking indoor court shoes",
            rulesAndSafety: "Non-marking soles checked at reception.",
            accessibilityDetails: "Ground-level indoor hall with seating bench.",
            cancellationPolicy: "Refund/credit available up to 12 hours prior.",
            supportContact: "sports-help@destiva.in",
            posterUrl: "/demo-posters/badminton-courts.jpg",
          },
          {
            organizerId: guildOrgId,
            title: "Sunrise Krishna Riverfront Cycling & Chai Ride",
            slug: "demo-sunrise-krishna-cycling-ride",
            summary:
              "22 km steady-pace morning ride starting near Bhavanipuram towards Prakasam Barrage, finishing with filter chai.",
            description:
              "Sample outdoor community ride suitable for road, hybrid, and geared city cycles. Ride marshals stay at front and sweep positions so nobody is left behind.",
            categorySlug: "drives-outdoor",
            eventType: "drive",
            status: "published",
            startAt: istOffsetDate(saturdayOffset, 5, 45),
            endAt: istOffsetDate(saturdayOffset, 8, 0),
            venueName: "Bhavanipuram Berm Park Gate",
            address: "Berm Park Main Gate, Bhavanipuram, Vijayawada 520012",
            localitySlug: "bhavanipuram",
            indoorOutdoor: "outdoor",
            priceMode: "free",
            priceAmountInr: 0,
            feeNotes: "Free community ride; breakfast/chai is pay-as-you-order.",
            capacity: 30,
            registeredCount: 14,
            capacityReliable: true,
            availabilityMode: "instant",
            ageRestriction: "16+ years (minors accompanied by guardian)",
            includedItems: "Route marshals and basic puncture kit support",
            whatToBring: "Helmet (mandatory), front/rear lights, water bottle",
            rulesAndSafety: "No helmet, no ride. Single-file riding on bridge stretches.",
            accessibilityDetails: "Outdoor paved road route.",
            cancellationPolicy: "Ride may shift start time in heavy rain.",
            supportContact: "rides-help@destiva.in",
            posterUrl: "/demo-posters/sunrise-cycling.jpg",
          },
          {
            organizerId: guildOrgId,
            title: "Hands-On South Indian Filter Coffee & Pour-Over Workshop",
            slug: "demo-filter-coffee-workshop-mg-road",
            summary:
              "Learn grind ratios, decoction timing, and manual pour-over brewing with single-estate Araku beans.",
            description:
              "Sample weekend workshop hosted off MG Road. Small batch hands-on tasting of 3 roast profiles plus a take-home brewing guide card.",
            categorySlug: "workshops-learning",
            eventType: "class_workshop",
            status: "published",
            startAt: istOffsetDate(saturdayOffset, 16, 30),
            endAt: istOffsetDate(saturdayOffset, 18, 30),
            venueSlug: "demo-labbipet-courtyard-studio",
            venueName: "Labbipet Courtyard Studio",
            address: "40-5-19, Tikkle Road, Labbipet, Vijayawada 520010",
            localitySlug: "labbipet",
            indoorOutdoor: "indoor",
            priceMode: "paid",
            priceAmountInr: 499,
            feeNotes: "Covers all tasting flights and Araku coffee beans used in class.",
            capacity: 15,
            registeredCount: 6,
            capacityReliable: true,
            availabilityMode: "instant",
            ageRestriction: "All ages (14+ recommended)",
            includedItems: "Brewing equipment during session, 3 tastings, printed brew sheet",
            whatToBring: "Nothing required — notebook optional",
            rulesAndSafety: "Hot water kettles used during supervised stations.",
            accessibilityDetails: "Seated workshop tables with step-free entry.",
            cancellationPolicy: "Full reschedule or cancellation up to 24 hours before.",
            supportContact: "workshops-help@destiva.in",
            posterUrl: "/demo-posters/filter-coffee.jpg",
          },
          {
            organizerId: guildOrgId,
            title: "Saturday Strategy Board Games & Chai Meetup",
            slug: "demo-board-games-meetup-moghalrajpuram",
            summary:
              "Play Catan, Azul, Splendor, and Wavelength with local regulars. Beginners welcome — rules taught at every table.",
            description:
              "Sample community meetup demonstrating a full-capacity listing state. All seats for this Saturday's session are currently taken.",
            categorySlug: "meetups-community",
            eventType: "meetup",
            status: "full",
            startAt: istOffsetDate(saturdayOffset, 17, 0),
            endAt: istOffsetDate(saturdayOffset, 20, 30),
            venueName: "Moghalrajpuram Book & Board Café",
            address: "32-11-4, Moghalrajpuram Main Road, Vijayawada 520010",
            localitySlug: "moghalrajpuram",
            indoorOutdoor: "indoor",
            priceMode: "paid",
            priceAmountInr: 150,
            feeNotes: "Table pass; includes one house masala chai.",
            capacity: 20,
            registeredCount: 20,
            capacityReliable: true,
            availabilityMode: "instant",
            ageRestriction: "15+ years",
            includedItems: "Access to 25+ board games and 1 beverage",
            whatToBring: "Just curiosity — game hosts explain rules",
            rulesAndSafety: "Keep drinks away from card components.",
            cancellationPolicy: "Transfers allowed up to 4 hours before start.",
            supportContact: "community-help@destiva.in",
            posterUrl: "/demo-posters/board-games-chai.jpg",
          },
          {
            organizerId: turfOrgId,
            title: "Sunday Sunset Pickleball Open Play Mixer",
            slug: "demo-sunday-pickleball-benz-circle",
            summary:
              "Two outdoor courts reserved for doubles rotation. Request a slot and venue staff confirm court allocation.",
            description:
              "Sample sports listing illustrating honest request-only availability when a facility coordinates walk-in and phone bookings manually.",
            categorySlug: "sports",
            subcategorySlug: "sports-pickleball",
            eventType: "sports_slot",
            status: "published",
            startAt: istOffsetDate(sundayOffset, 17, 30),
            endAt: istOffsetDate(sundayOffset, 19, 0),
            venueSlug: "demo-benz-circle-box-turf",
            venueName: "Benz Circle Box Turf Arena",
            address: "Plot 14, Service Road, Benz Circle, Vijayawada 520010",
            localitySlug: "benz-circle",
            indoorOutdoor: "outdoor",
            priceMode: "paid",
            priceAmountInr: 350,
            feeNotes: "Payable after venue confirms slot availability.",
            capacity: 12,
            registeredCount: 4,
            capacityReliable: false,
            availabilityMode: "request_only",
            ageRestriction: "14+ years",
            includedItems: "Court access, nets, and pickleballs",
            whatToBring: "Court shoes; spare paddles available on request",
            rulesAndSafety: "Court booking is confirmed only after venue acknowledgement.",
            accessibilityDetails: "Ground-level court entry.",
            cancellationPolicy: "No charge if request is not confirmed.",
            supportContact: "sports-help@destiva.in",
            posterUrl: "/demo-posters/pickleball-mixer.jpg",
          },
          {
            organizerId: cultureOrgId,
            title: "Kuchipudi & Telugu Folk Heritage Showcase",
            slug: "demo-kuchipudi-folk-showcase-governorpet",
            summary:
              "An evening of classical Kuchipudi excerpts and coastal Andhra folk storytelling. Seat reservations handled by enquiry.",
            description:
              "Sample cultural event demonstrating an unverified/submitted organiser and enquiry-only booking mode where capacity is managed directly by the cultural trust.",
            categorySlug: "culture-festivals",
            eventType: "one_time",
            status: "published",
            startAt: istOffsetDate(sundayOffset, 18, 30),
            endAt: istOffsetDate(sundayOffset, 20, 30),
            venueName: "Governorpet Kalakshetra Mini Auditorium",
            address: "Eluru Road, Governorpet, Vijayawada 520002",
            localitySlug: "governorpet",
            indoorOutdoor: "indoor",
            priceMode: "enquiry",
            priceAmountInr: null,
            feeNotes: "Donor passes available by direct organiser enquiry.",
            capacity: null,
            registeredCount: 0,
            capacityReliable: false,
            availabilityMode: "enquiry_only",
            ageRestriction: "All ages welcome",
            includedItems: "2-hour stage programme with live percussion ensemble",
            whatToBring: "Arrive 15 minutes before curtain rise",
            rulesAndSafety: "Flash photography prohibited during performance.",
            accessibilityDetails: "Wheelchair seating in front row upon prior request.",
            cancellationPolicy: "Enquiry passes follow auditorium seating terms.",
            supportContact: "culture-help@destiva.in",
            posterUrl: "/demo-posters/kuchipudi-heritage.jpg",
          },
          {
            organizerId: guildOrgId,
            title: "Tadepalli Riverside Sunset Indie Session (Cancelled)",
            slug: "demo-tadepalli-indie-session-cancelled",
            summary:
              "Open-air indie acoustic gathering on the Tadepalli riverfront lawn — cancelled due to weather advisory.",
            description:
              "Sample cancelled event demonstrating transparent cancellation messaging and disabled booking actions.",
            categorySlug: "music-live",
            eventType: "one_time",
            status: "cancelled",
            startAt: istOffsetDate(3, 18, 0),
            endAt: istOffsetDate(3, 20, 30),
            venueName: "Tadepalli Riverfront Lawn",
            address: "Canal Bund Road, Tadepalli, Vijayawada 522501",
            localitySlug: "tadepalli",
            indoorOutdoor: "outdoor",
            priceMode: "free",
            priceAmountInr: 0,
            capacity: 50,
            registeredCount: 18,
            capacityReliable: true,
            availabilityMode: "instant",
            cancellationPolicy: "Cancelled events are notified to all registrants.",
            cancellationReason:
              "Cancelled due to evening squall forecast at the open riverfront site. A new indoor date will be announced separately.",
            supportContact: "events-help@destiva.in",
            posterUrl: "/demo-posters/indie-riverfront.jpg",
          },
        ];

        for (const ev of eventSeeds) {
          const categoryId = catBySlug.get(ev.categorySlug);
          if (!categoryId) continue;

          const subcategoryId = ev.subcategorySlug
            ? catBySlug.get(ev.subcategorySlug) ?? null
            : null;
          const locality = locBySlug.get(ev.localitySlug);
          const venueId = ev.venueSlug ? venueBySlug.get(ev.venueSlug) ?? null : null;

          const [insertedEvent] = await db
            .insert(events)
            .values({
              organizerId: ev.organizerId,
              title: ev.title,
              slug: ev.slug,
              summary: ev.summary,
              description: ev.description,
              categoryId,
              subcategoryId,
              eventType: ev.eventType,
              status: ev.status,
              startAt: ev.startAt,
              endAt: ev.endAt,
              timezone: "Asia/Kolkata",
              venueId,
              venueName: ev.venueName,
              address: ev.address,
              cityId: vijayawada.id,
              localityId: locality?.id ?? null,
              latitude: locality?.latitude ?? null,
              longitude: locality?.longitude ?? null,
              indoorOutdoor: ev.indoorOutdoor,
              priceMode: ev.priceMode,
              priceAmountInr: ev.priceAmountInr,
              feeNotes: ev.feeNotes ?? null,
              capacity: ev.capacity,
              registeredCount: ev.registeredCount,
              capacityReliable: ev.capacityReliable,
              availabilityMode: ev.availabilityMode,
              ageRestriction: ev.ageRestriction ?? null,
              eligibilityNotes: ev.eligibilityNotes ?? null,
              includedItems: ev.includedItems ?? null,
              whatToBring: ev.whatToBring ?? null,
              rulesAndSafety: ev.rulesAndSafety ?? null,
              accessibilityDetails: ev.accessibilityDetails ?? null,
              cancellationPolicy: ev.cancellationPolicy ?? null,
              cancellationReason: ev.cancellationReason ?? null,
              supportContact: ev.supportContact,
              posterUrl: ev.posterUrl,
              isDemoContent: true,
              publishedAt: now,
            })
            .onConflictDoNothing({ target: events.slug })
            .returning({ id: events.id });

          if (insertedEvent) {
            demoEventsSeeded += 1;
            await db.insert(eventMedia).values({
              eventId: insertedEvent.id,
              storagePath: ev.posterUrl,
              altText: `${ev.title} sample poster`,
              mediaType: "poster",
              sortOrder: 0,
            });
          } else {
            // Keep existing demo poster path, schedule & support contact synced
            await db
              .update(events)
              .set({
                posterUrl: ev.posterUrl,
                supportContact: ev.supportContact,
                startAt: ev.startAt,
                endAt: ev.endAt,
              })
              .where(eq(events.slug, ev.slug));

            const [existingEv] = await db
              .select({ id: events.id })
              .from(events)
              .where(eq(events.slug, ev.slug))
              .limit(1);
            if (existingEv) {
              await db
                .update(eventMedia)
                .set({ storagePath: ev.posterUrl })
                .where(
                  sql`${eventMedia.eventId} = ${existingEv.id} AND ${eventMedia.storagePath} LIKE '%.svg'`,
                );
            }
          }
        }
      }
    }
  }

  return {
    citiesSeeded: citySeeds.length,
    localitiesSeeded,
    categoriesSeeded,
    demoUsersSeeded,
    demoEventsSeeded,
  };
}

const globalForSeed = globalThis as typeof globalThis & {
  __destivaSeedPromise?: Promise<void>;
};

export async function ensureSeeded(db: AppDatabase): Promise<void> {
  if (!globalForSeed.__destivaSeedPromise) {
    globalForSeed.__destivaSeedPromise = (async () => {
      const env = getServerEnv();
      // Production cold starts should not replay ~60 reference upserts when core taxonomy is already present.
      if (!env.ENABLE_DEMO_SEED && env.NODE_ENV === "production") {
        const [cityRow] = await db
          .select({ id: cities.id })
          .from(cities)
          .where(eq(cities.slug, "vijayawada"))
          .limit(1);
        if (cityRow) {
          const [catRow] = await db
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.slug, "other"))
            .limit(1);
          if (catRow) {
            return;
          }
        }
      }
      await seedDatabase(db);
    })().catch((error) => {
      globalForSeed.__destivaSeedPromise = undefined;
      throw error;
    });
  }
  return globalForSeed.__destivaSeedPromise;
}
