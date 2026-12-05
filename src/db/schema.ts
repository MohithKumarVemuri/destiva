import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const APP_ROLES = [
  "attendee",
  "organiser",
  "venue_manager",
  "admin",
] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const ROLE_STATUSES = ["active", "pending", "suspended"] as const;
export type RoleStatus = (typeof ROLE_STATUSES)[number];

export const CATEGORY_ACCENTS = [
  "forest",
  "amber",
  "teal",
  "terracotta",
  "indigo",
  "neutral",
] as const;
export type CategoryAccent = (typeof CATEGORY_ACCENTS)[number];

export const VERIFICATION_STATUSES = [
  "unverified",
  "submitted",
  "under_review",
  "verified",
  "rejected",
  "suspended",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const EVENT_TYPES = [
  "one_time",
  "recurring",
  "sports_slot",
  "tournament",
  "class_workshop",
  "meetup",
  "party",
  "drive",
  "other",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_STATUSES = [
  "draft",
  "pending_review",
  "published",
  "full",
  "cancelled",
  "completed",
  "rejected",
  "archived",
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const PRICE_MODES = ["free", "paid", "enquiry"] as const;
export type PriceMode = (typeof PRICE_MODES)[number];

export const AVAILABILITY_MODES = [
  "instant",
  "request_only",
  "enquiry_only",
] as const;
export type AvailabilityMode = (typeof AVAILABILITY_MODES)[number];

export const INDOOR_OUTDOOR_MODES = [
  "indoor",
  "outdoor",
  "hybrid",
  "unspecified",
] as const;
export type IndoorOutdoorMode = (typeof INDOOR_OUTDOOR_MODES)[number];

export const EVENT_MEDIA_TYPES = ["poster", "gallery"] as const;
export type EventMediaType = (typeof EVENT_MEDIA_TYPES)[number];

export const SAVED_ITEM_TYPES = ["event", "venue"] as const;
export type SavedItemType = (typeof SAVED_ITEM_TYPES)[number];

export const cities = pgTable(
  "cities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    state: text("state").notNull(),
    country: text("country").notNull().default("India"),
    slug: text("slug").notNull(),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    isActive: boolean("is_active").notNull().default(true),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("cities_slug_uidx").on(table.slug),
    index("cities_active_idx").on(table.isActive),
  ],
);

export const localities = pgTable(
  "localities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("localities_city_slug_uidx").on(table.cityId, table.slug),
    index("localities_city_active_idx").on(table.cityId, table.isActive),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "set null",
    }),
    accentToken: text("accent_token").$type<CategoryAccent>().notNull().default("neutral"),
    iconName: text("icon_name").notNull().default("compass"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("categories_slug_uidx").on(table.slug),
    index("categories_parent_sort_idx").on(table.parentId, table.sortOrder),
  ],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    isDemoAccount: boolean("is_demo_account").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_uidx").on(table.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_uidx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const profiles = pgTable(
  "profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    avatarUrl: text("avatar_url"),
    cityId: uuid("city_id").references(() => cities.id, {
      onDelete: "set null",
    }),
    localityId: uuid("locality_id").references(() => localities.id, {
      onDelete: "set null",
    }),
    preferredLanguage: text("preferred_language").notNull().default("en"),
    preferences: jsonb("preferences")
      .$type<{
        interestedCategorySlugs?: string[];
        notificationsEmail?: boolean;
      }>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("profiles_city_idx").on(table.cityId)],
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").$type<AppRole>().notNull(),
    status: text("status").$type<RoleStatus>().notNull().default("active"),
    grantedBy: uuid("granted_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("user_roles_user_role_uidx").on(table.userId, table.role),
    index("user_roles_role_status_idx").on(table.role, table.status),
    check(
      "user_roles_role_check",
      sql`${table.role} IN ('attendee', 'organiser', 'venue_manager', 'admin')`,
    ),
    check(
      "user_roles_status_check",
      sql`${table.status} IN ('active', 'pending', 'suspended')`,
    ),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_logs_actor_idx").on(table.actorUserId),
    index("audit_logs_target_idx").on(table.targetType, table.targetId),
    index("audit_logs_created_idx").on(table.createdAt),
  ],
);

export const organizers = pgTable(
  "organizers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    organizerType: text("organizer_type").notNull().default("community"),
    contactName: text("contact_name"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    websiteUrl: text("website_url"),
    cityId: uuid("city_id").references(() => cities.id, {
      onDelete: "set null",
    }),
    operatingArea: text("operating_area"),
    policyAcceptedAt: timestamp("policy_accepted_at", { withTimezone: true }),
    verificationStatus: text("verification_status")
      .$type<VerificationStatus>()
      .notNull()
      .default("unverified"),
    isDemoContent: boolean("is_demo_content").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("organizers_slug_uidx").on(table.slug),
    index("organizers_owner_idx").on(table.ownerUserId),
    index("organizers_city_verification_idx").on(
      table.cityId,
      table.verificationStatus,
    ),
    check(
      "organizers_verification_status_check",
      sql`${table.verificationStatus} IN ('unverified', 'submitted', 'under_review', 'verified', 'rejected', 'suspended')`,
    ),
  ],
);

export const venues = pgTable(
  "venues",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    address: text("address").notNull(),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "restrict" }),
    localityId: uuid("locality_id").references(() => localities.id, {
      onDelete: "set null",
    }),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    mapUrl: text("map_url"),
    verificationStatus: text("verification_status")
      .$type<VerificationStatus>()
      .notNull()
      .default("unverified"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    amenities: jsonb("amenities").$type<string[]>().notNull().default([]),
    isDemoContent: boolean("is_demo_content").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("venues_slug_uidx").on(table.slug),
    index("venues_organizer_idx").on(table.organizerId),
    index("venues_city_locality_idx").on(table.cityId, table.localityId),
    check(
      "venues_verification_status_check",
      sql`${table.verificationStatus} IN ('unverified', 'submitted', 'under_review', 'verified', 'rejected', 'suspended')`,
    ),
  ],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    subcategoryId: uuid("subcategory_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    eventType: text("event_type")
      .$type<EventType>()
      .notNull()
      .default("one_time"),
    status: text("status")
      .$type<EventStatus>()
      .notNull()
      .default("draft"),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    venueId: uuid("venue_id").references(() => venues.id, {
      onDelete: "set null",
    }),
    venueName: text("venue_name").notNull(),
    address: text("address").notNull(),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "restrict" }),
    localityId: uuid("locality_id").references(() => localities.id, {
      onDelete: "set null",
    }),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    mapUrl: text("map_url"),
    indoorOutdoor: text("indoor_outdoor")
      .$type<IndoorOutdoorMode>()
      .notNull()
      .default("unspecified"),
    priceMode: text("price_mode")
      .$type<PriceMode>()
      .notNull()
      .default("free"),
    priceAmountInr: integer("price_amount_inr"),
    feeNotes: text("fee_notes"),
    capacity: integer("capacity"),
    registeredCount: integer("registered_count").notNull().default(0),
    capacityReliable: boolean("capacity_reliable").notNull().default(false),
    availabilityMode: text("availability_mode")
      .$type<AvailabilityMode>()
      .notNull()
      .default("enquiry_only"),
    registrationOpenAt: timestamp("registration_open_at", {
      withTimezone: true,
    }),
    registrationCloseAt: timestamp("registration_close_at", {
      withTimezone: true,
    }),
    ageRestriction: text("age_restriction"),
    eligibilityNotes: text("eligibility_notes"),
    includedItems: text("included_items"),
    whatToBring: text("what_to_bring"),
    rulesAndSafety: text("rules_and_safety"),
    accessibilityDetails: text("accessibility_details"),
    cancellationPolicy: text("cancellation_policy"),
    cancellationReason: text("cancellation_reason"),
    supportContact: text("support_contact"),
    posterUrl: text("poster_url"),
    isDemoContent: boolean("is_demo_content").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("events_slug_uidx").on(table.slug),
    index("events_city_status_start_idx").on(
      table.cityId,
      table.status,
      table.startAt,
    ),
    index("events_category_idx").on(table.categoryId),
    index("events_subcategory_idx").on(table.subcategoryId),
    index("events_locality_idx").on(table.localityId),
    index("events_organizer_idx").on(table.organizerId),
    check(
      "events_type_check",
      sql`${table.eventType} IN ('one_time', 'recurring', 'sports_slot', 'tournament', 'class_workshop', 'meetup', 'party', 'drive', 'other')`,
    ),
    check(
      "events_status_check",
      sql`${table.status} IN ('draft', 'pending_review', 'published', 'full', 'cancelled', 'completed', 'rejected', 'archived')`,
    ),
    check(
      "events_price_mode_check",
      sql`${table.priceMode} IN ('free', 'paid', 'enquiry')`,
    ),
    check(
      "events_availability_mode_check",
      sql`${table.availabilityMode} IN ('instant', 'request_only', 'enquiry_only')`,
    ),
    check(
      "events_indoor_outdoor_check",
      sql`${table.indoorOutdoor} IN ('indoor', 'outdoor', 'hybrid', 'unspecified')`,
    ),
    check(
      "events_price_non_negative_check",
      sql`${table.priceAmountInr} IS NULL OR ${table.priceAmountInr} >= 0`,
    ),
    check(
      "events_capacity_non_negative_check",
      sql`${table.capacity} IS NULL OR ${table.capacity} >= 0`,
    ),
    check(
      "events_registered_non_negative_check",
      sql`${table.registeredCount} >= 0`,
    ),
    check("events_end_after_start_check", sql`${table.endAt} >= ${table.startAt}`),
  ],
);

export const eventMedia = pgTable(
  "event_media",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    storagePath: text("storage_path").notNull(),
    altText: text("alt_text"),
    mediaType: text("media_type")
      .$type<EventMediaType>()
      .notNull()
      .default("gallery"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("event_media_event_sort_idx").on(table.eventId, table.sortOrder)],
);

export const savedItems = pgTable(
  "saved_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: text("item_type").$type<SavedItemType>().notNull(),
    itemId: uuid("item_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("saved_items_user_item_uidx").on(
      table.userId,
      table.itemType,
      table.itemId,
    ),
    index("saved_items_user_created_idx").on(table.userId, table.createdAt),
    check(
      "saved_items_item_type_check",
      sql`${table.itemType} IN ('event', 'venue')`,
    ),
  ],
);
