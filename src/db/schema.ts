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

export const BOOKING_STATUSES = [
  "confirmed",
  "awaiting_payment",
  "pending",
  "failed",
  "cancelled",
  "completed",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "free",
  "pending_payment",
  "paid_sandbox",
  "payment_failed",
  "pay_at_venue",
  "paid_demo",
  "refund_pending",
  "partially_refunded",
  "refunded",
  "not_required",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_TRANSACTION_STATUSES = [
  "created",
  "authorized",
  "captured",
  "failed",
  "expired",
  "partially_refunded",
  "refunded",
] as const;
export type PaymentTransactionStatus =
  (typeof PAYMENT_TRANSACTION_STATUSES)[number];

export const PAYMENT_REFUND_STATUSES = [
  "requested",
  "processing",
  "completed",
  "failed",
  "rejected",
] as const;
export type PaymentRefundStatus = (typeof PAYMENT_REFUND_STATUSES)[number];

export const WEBHOOK_PROCESSING_STATUSES = [
  "processed",
  "ignored_duplicate",
  "rejected_signature",
  "failed",
] as const;
export type WebhookProcessingStatus =
  (typeof WEBHOOK_PROCESSING_STATUSES)[number];

export const TICKET_STATUSES = [
  "issued",
  "checked_in",
  "cancelled",
  "expired",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const NOTIFICATION_AUDIENCES = [
  "attendee",
  "organiser",
  "venue",
  "system",
] as const;
export type NotificationAudience = (typeof NOTIFICATION_AUDIENCES)[number];

export const NOTIFICATION_TYPES = [
  "booking_confirmed",
  "ticket_issued",
  "booking_cancelled",
  "capacity_milestone",
  "event_updated",
  "event_cancelled",
  "event_reminder",
  "refund_updated",
  "payment_captured",
  "payment_failed",
  "refund_requested",
  "refund_completed",
  "refund_failed",
  "venue_reservation_confirmed",
  "venue_reservation_cancelled",
  "verification_updated",
  "moderation_action",
  "weekly_digest",
  "reengagement_nudge",
  "saved_event_update",
  "referral_updated",
  "group_plan_invite",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const REFERRAL_STATUSES = [
  "attributed",
  "qualified",
  "reward_granted",
  "rejected",
] as const;
export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

export const REFERRAL_REWARD_TYPES = [
  "none",
  "early_access_perk",
  "verified_explorer_badge",
] as const;
export type ReferralRewardType = (typeof REFERRAL_REWARD_TYPES)[number];

export const GROUP_PLAN_STATUSES = [
  "open",
  "locked",
  "cancelled",
  "completed",
] as const;
export type GroupPlanStatus = (typeof GROUP_PLAN_STATUSES)[number];

export const GROUP_PLAN_PAYMENT_MODES = [
  "individual_checkout",
  "host_covered",
] as const;
export type GroupPlanPaymentMode = (typeof GROUP_PLAN_PAYMENT_MODES)[number];

export const GROUP_RSVP_STATUSES = [
  "invited",
  "going",
  "declined",
  "cancelled",
] as const;
export type GroupRsvpStatus = (typeof GROUP_RSVP_STATUSES)[number];

export const LOYALTY_BADGE_CODES = [
  "first_checkin",
  "three_experiences",
  "multi_locality_explorer",
  "referral_champion",
  "community_group_host",
] as const;
export type LoyaltyBadgeCode = (typeof LOYALTY_BADGE_CODES)[number];

export const ANALYTICS_EVENT_NAMES = [
  "auth_registered",
  "referral_attributed",
  "referral_qualified",
  "experience_shared",
  "group_plan_created",
  "group_plan_joined",
  "event_viewed",
  "event_saved",
  "booking_confirmed",
  "booking_checkin",
  "city_switched",
  "organiser_onboarded",
  "venue_onboarded",
] as const;
export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

export const VENUE_RESERVATION_STATUSES = [
  "confirmed",
  "cancelled",
  "completed",
] as const;
export type VenueReservationStatus = (typeof VENUE_RESERVATION_STATUSES)[number];

export const VENUE_RESERVATION_SOURCES = ["online", "walk_in"] as const;
export type VenueReservationSource = (typeof VENUE_RESERVATION_SOURCES)[number];

export const VENUE_BLOCK_REASONS = [
  "maintenance",
  "temporary_closure",
  "walk_in_hold",
  "private_event",
] as const;
export type VenueBlockReason = (typeof VENUE_BLOCK_REASONS)[number];

export const REPORT_STATUSES = [
  "open",
  "under_review",
  "resolved",
  "dismissed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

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
        weeklyDigestOptIn?: boolean;
        savedUpdatesOptIn?: boolean;
        reengagementOptIn?: boolean;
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
    operatingHours: jsonb("operating_hours")
      .$type<{
        open: string;
        close: string;
        days: string[];
        note?: string;
      }>()
      .notNull()
      .default({
        open: "06:00",
        close: "22:00",
        days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      }),
    cancellationPolicy: text("cancellation_policy"),
    bannerUrl: text("banner_url"),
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

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingRef: text("booking_ref").notNull(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    unitPriceInr: integer("unit_price_inr").notNull().default(0),
    baseAmountInr: integer("base_amount_inr").notNull().default(0),
    platformFeeInr: integer("platform_fee_inr").notNull().default(0),
    taxInr: integer("tax_inr").notNull().default(0),
    discountInr: integer("discount_inr").notNull().default(0),
    totalAmountInr: integer("total_amount_inr").notNull().default(0),
    status: text("status").$type<BookingStatus>().notNull().default("confirmed"),
    paymentStatus: text("payment_status")
      .$type<PaymentStatus>()
      .notNull()
      .default("free"),
    attendeeName: text("attendee_name").notNull(),
    showAvatarOnTicket: boolean("show_avatar_on_ticket").notNull().default(false),
    attendeeNote: text("attendee_note"),
    receiptNumber: text("receipt_number"),
    checkoutExpiresAt: timestamp("checkout_expires_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancellationReason: text("cancellation_reason"),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("bookings_ref_uidx").on(table.bookingRef),
    uniqueIndex("bookings_active_user_event_uidx")
      .on(table.userId, table.eventId)
      .where(sql`${table.status} IN ('confirmed', 'awaiting_payment', 'pending')`),
    index("bookings_user_created_idx").on(table.userId, table.createdAt),
    index("bookings_event_status_idx").on(table.eventId, table.status),
    check("bookings_quantity_check", sql`${table.quantity} >= 1 AND ${table.quantity} <= 10`),
    check(
      "bookings_status_check",
      sql`${table.status} IN ('confirmed', 'awaiting_payment', 'pending', 'failed', 'cancelled', 'completed')`,
    ),
    check(
      "bookings_payment_status_check",
      sql`${table.paymentStatus} IN ('free', 'pending_payment', 'paid_sandbox', 'payment_failed', 'pay_at_venue', 'paid_demo', 'refund_pending', 'partially_refunded', 'refunded', 'not_required')`,
    ),
  ],
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketRef: text("ticket_ref").notNull(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seatIndex: integer("seat_index").notNull().default(1),
    holderName: text("holder_name").notNull(),
    showAvatarOnTicket: boolean("show_avatar_on_ticket").notNull().default(false),
    qrTokenHash: text("qr_token_hash").notNull(),
    qrTokenEncrypted: text("qr_token_encrypted").notNull(),
    status: text("status").$type<TicketStatus>().notNull().default("issued"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInByUserId: uuid("checked_in_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tickets_ref_uidx").on(table.ticketRef),
    uniqueIndex("tickets_qr_hash_uidx").on(table.qrTokenHash),
    index("tickets_booking_idx").on(table.bookingId),
    index("tickets_event_status_idx").on(table.eventId, table.status),
    index("tickets_user_idx").on(table.userId),
    check(
      "tickets_status_check",
      sql`${table.status} IN ('issued', 'checked_in', 'cancelled', 'expired')`,
    ),
  ],
);

export const ticketCheckins = pgTable(
  "ticket_checkins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketId: uuid("ticket_id").references(() => tickets.id, {
      onDelete: "cascade",
    }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    scannedByUserId: uuid("scanned_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    method: text("method").notNull().default("qr"),
    outcome: text("outcome").notNull(),
    detail: text("detail"),
    scannedAt: timestamp("scanned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("ticket_checkins_event_scanned_idx").on(
      table.eventId,
      table.scannedAt,
    ),
    index("ticket_checkins_ticket_idx").on(table.ticketId),
    check(
      "ticket_checkins_method_check",
      sql`${table.method} IN ('qr', 'manual')`,
    ),
    check(
      "ticket_checkins_outcome_check",
      sql`${table.outcome} IN ('checked_in', 'already_checked_in', 'cancelled', 'expired', 'wrong_event', 'invalid')`,
    ),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipientUserId: uuid("recipient_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    audience: text("audience")
      .$type<NotificationAudience>()
      .notNull()
      .default("attendee"),
    type: text("type").$type<NotificationType>().notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    eventId: uuid("event_id").references(() => events.id, {
      onDelete: "cascade",
    }),
    bookingId: uuid("booking_id").references(() => bookings.id, {
      onDelete: "cascade",
    }),
    eventTitle: text("event_title"),
    bookingRef: text("booking_ref"),
    ticketCount: integer("ticket_count"),
    statusLabel: text("status_label"),
    actionUrl: text("action_url"),
    dedupeKey: text("dedupe_key"),
    isRead: boolean("is_read").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("notifications_recipient_unread_idx").on(
      table.recipientUserId,
      table.isRead,
      table.createdAt,
    ),
    index("notifications_recipient_audience_idx").on(
      table.recipientUserId,
      table.audience,
      table.createdAt,
    ),
    uniqueIndex("notifications_recipient_dedupe_uidx").on(
      table.recipientUserId,
      table.dedupeKey,
    ),
    check(
      "notifications_audience_check",
      sql`${table.audience} IN ('attendee', 'organiser', 'venue', 'system')`,
    ),
    check(
      "notifications_type_check",
      sql`${table.type} IN ('booking_confirmed', 'ticket_issued', 'booking_cancelled', 'capacity_milestone', 'event_updated', 'event_cancelled', 'event_reminder', 'refund_updated', 'payment_captured', 'payment_failed', 'refund_requested', 'refund_completed', 'refund_failed', 'venue_reservation_confirmed', 'venue_reservation_cancelled', 'verification_updated', 'moderation_action', 'weekly_digest', 'reengagement_nudge', 'saved_event_update', 'referral_updated', 'group_plan_invite')`,
    ),
  ],
);

export const venueFacilities = pgTable(
  "venue_facilities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sportOrActivity: text("sport_or_activity").notNull(),
    surfaceType: text("surface_type"),
    description: text("description"),
    slotDurationMinutes: integer("slot_duration_minutes").notNull().default(60),
    pricePerSlotInr: integer("price_per_slot_inr").notNull().default(0),
    capacityPerSlot: integer("capacity_per_slot").notNull().default(1),
    openTime: text("open_time").notNull().default("06:00"),
    closeTime: text("close_time").notNull().default("22:00"),
    isActive: boolean("is_active").notNull().default(true),
    isDemoContent: boolean("is_demo_content").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("venue_facilities_venue_active_idx").on(table.venueId, table.isActive),
    check(
      "venue_facilities_duration_check",
      sql`${table.slotDurationMinutes} >= 30 AND ${table.slotDurationMinutes} <= 240`,
    ),
    check(
      "venue_facilities_price_check",
      sql`${table.pricePerSlotInr} >= 0`,
    ),
    check(
      "venue_facilities_capacity_check",
      sql`${table.capacityPerSlot} >= 1`,
    ),
  ],
);

export const venueSlotBlocks = pgTable(
  "venue_slot_blocks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    facilityId: uuid("facility_id")
      .notNull()
      .references(() => venueFacilities.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    reason: text("reason").$type<VenueBlockReason>().notNull().default("maintenance"),
    notes: text("notes"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("venue_slot_blocks_facility_time_idx").on(
      table.facilityId,
      table.startAt,
      table.endAt,
    ),
    check("venue_slot_blocks_end_after_start_check", sql`${table.endAt} > ${table.startAt}`),
    check(
      "venue_slot_blocks_reason_check",
      sql`${table.reason} IN ('maintenance', 'temporary_closure', 'walk_in_hold', 'private_event')`,
    ),
  ],
);

export const venueReservations = pgTable(
  "venue_reservations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reservationRef: text("reservation_ref").notNull(),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "cascade" }),
    facilityId: uuid("facility_id")
      .notNull()
      .references(() => venueFacilities.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    customerName: text("customer_name").notNull(),
    customerContact: text("customer_contact"),
    source: text("source")
      .$type<VenueReservationSource>()
      .notNull()
      .default("online"),
    slotDate: text("slot_date").notNull(),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    priceInr: integer("price_inr").notNull().default(0),
    paymentStatus: text("payment_status")
      .$type<PaymentStatus>()
      .notNull()
      .default("pay_at_venue"),
    status: text("status")
      .$type<VenueReservationStatus>()
      .notNull()
      .default("confirmed"),
    notes: text("notes"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancellationReason: text("cancellation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("venue_reservations_ref_uidx").on(table.reservationRef),
    uniqueIndex("venue_reservations_active_slot_uidx")
      .on(table.facilityId, table.startAt, table.endAt)
      .where(sql`${table.status} = 'confirmed'`),
    index("venue_reservations_venue_date_idx").on(table.venueId, table.slotDate),
    index("venue_reservations_facility_time_idx").on(
      table.facilityId,
      table.startAt,
      table.endAt,
    ),
    index("venue_reservations_user_idx").on(table.userId, table.createdAt),
    check("venue_reservations_end_after_start_check", sql`${table.endAt} > ${table.startAt}`),
    check(
      "venue_reservations_status_check",
      sql`${table.status} IN ('confirmed', 'cancelled', 'completed')`,
    ),
    check(
      "venue_reservations_source_check",
      sql`${table.source} IN ('online', 'walk_in')`,
    ),
  ],
);

export const moderationReports = pgTable(
  "moderation_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterUserId: uuid("reporter_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    reason: text("reason").notNull(),
    details: text("details"),
    status: text("status").$type<ReportStatus>().notNull().default("open"),
    resolutionNotes: text("resolution_notes"),
    resolvedByUserId: uuid("resolved_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("moderation_reports_status_created_idx").on(
      table.status,
      table.createdAt,
    ),
    index("moderation_reports_target_idx").on(table.targetType, table.targetId),
    check(
      "moderation_reports_target_type_check",
      sql`${table.targetType} IN ('event', 'organizer', 'venue')`,
    ),
    check(
      "moderation_reports_status_check",
      sql`${table.status} IN ('open', 'under_review', 'resolved', 'dismissed')`,
    ),
  ],
);

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("razorpay_sandbox"),
    mode: text("mode").notNull().default("sandbox"),
    gatewayOrderId: text("gateway_order_id").notNull(),
    gatewayPaymentId: text("gateway_payment_id"),
    receiptNumber: text("receipt_number").notNull(),
    currency: text("currency").notNull().default("INR"),
    baseAmountInr: integer("base_amount_inr").notNull().default(0),
    platformFeeInr: integer("platform_fee_inr").notNull().default(0),
    taxInr: integer("tax_inr").notNull().default(0),
    discountInr: integer("discount_inr").notNull().default(0),
    totalAmountInr: integer("total_amount_inr").notNull().default(0),
    amountPaise: integer("amount_paise").notNull().default(0),
    refundedAmountInr: integer("refunded_amount_inr").notNull().default(0),
    status: text("status")
      .$type<PaymentTransactionStatus>()
      .notNull()
      .default("created"),
    methodHint: text("method_hint"),
    failureCode: text("failure_code"),
    failureReason: text("failure_reason"),
    verifiedVia: text("verified_via"),
    signatureVerified: boolean("signature_verified").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payment_transactions_order_uidx").on(table.gatewayOrderId),
    uniqueIndex("payment_transactions_payment_uidx").on(table.gatewayPaymentId),
    uniqueIndex("payment_transactions_receipt_uidx").on(table.receiptNumber),
    index("payment_transactions_booking_idx").on(table.bookingId),
    index("payment_transactions_user_idx").on(table.userId, table.createdAt),
    index("payment_transactions_organizer_idx").on(
      table.organizerId,
      table.createdAt,
    ),
    index("payment_transactions_status_idx").on(table.status, table.createdAt),
    check(
      "payment_transactions_amounts_check",
      sql`${table.baseAmountInr} >= 0 AND ${table.platformFeeInr} >= 0 AND ${table.taxInr} >= 0 AND ${table.discountInr} >= 0 AND ${table.totalAmountInr} >= 0 AND ${table.amountPaise} >= 0 AND ${table.refundedAmountInr} >= 0 AND ${table.refundedAmountInr} <= ${table.totalAmountInr}`,
    ),
    check(
      "payment_transactions_status_check",
      sql`${table.status} IN ('created', 'authorized', 'captured', 'failed', 'expired', 'partially_refunded', 'refunded')`,
    ),
    check(
      "payment_transactions_mode_check",
      sql`${table.mode} IN ('sandbox', 'razorpay_test')`,
    ),
  ],
);

export const paymentRefunds = pgTable(
  "payment_refunds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    refundRef: text("refund_ref").notNull(),
    paymentTransactionId: uuid("payment_transaction_id")
      .notNull()
      .references(() => paymentTransactions.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    requestedByUserId: uuid("requested_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    idempotencyKey: text("idempotency_key").notNull(),
    gatewayRefundId: text("gateway_refund_id"),
    amountInr: integer("amount_inr").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    reason: text("reason").notNull(),
    policyTier: text("policy_tier").notNull().default("full_24h"),
    status: text("status")
      .$type<PaymentRefundStatus>()
      .notNull()
      .default("requested"),
    failureReason: text("failure_reason"),
    rejectionReason: text("rejection_reason"),
    gatewayPayloadSummary: text("gateway_payload_summary"),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payment_refunds_ref_uidx").on(table.refundRef),
    uniqueIndex("payment_refunds_idempotency_uidx").on(table.idempotencyKey),
    uniqueIndex("payment_refunds_gateway_uidx").on(table.gatewayRefundId),
    index("payment_refunds_tx_idx").on(table.paymentTransactionId),
    index("payment_refunds_booking_idx").on(table.bookingId),
    index("payment_refunds_status_idx").on(table.status, table.createdAt),
    check(
      "payment_refunds_amount_check",
      sql`${table.amountInr} > 0 AND ${table.amountPaise} > 0`,
    ),
    check(
      "payment_refunds_status_check",
      sql`${table.status} IN ('requested', 'processing', 'completed', 'failed', 'rejected')`,
    ),
  ],
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull().default("razorpay"),
    gatewayEventId: text("gateway_event_id").notNull(),
    eventType: text("event_type").notNull(),
    signatureValid: boolean("signature_valid").notNull().default(false),
    payloadHash: text("payload_hash").notNull(),
    relatedOrderId: text("related_order_id"),
    relatedPaymentId: text("related_payment_id"),
    relatedRefundId: text("related_refund_id"),
    processingStatus: text("processing_status")
      .$type<WebhookProcessingStatus>()
      .notNull()
      .default("processed"),
    errorMessage: text("error_message"),
    payloadJson: text("payload_json").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("webhook_events_gateway_event_uidx").on(table.gatewayEventId),
    index("webhook_events_type_idx").on(table.eventType, table.receivedAt),
    index("webhook_events_order_idx").on(table.relatedOrderId),
    check(
      "webhook_events_processing_status_check",
      sql`${table.processingStatus} IN ('processed', 'ignored_duplicate', 'rejected_signature', 'failed')`,
    ),
  ],
);

export const referralProfiles = pgTable(
  "referral_profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("referral_profiles_code_uidx").on(table.code)],
);

export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    referrerUserId: uuid("referrer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    referredUserId: uuid("referred_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    referralCode: text("referral_code").notNull(),
    status: text("status")
      .$type<ReferralStatus>()
      .notNull()
      .default("attributed"),
    rewardType: text("reward_type")
      .$type<ReferralRewardType>()
      .notNull()
      .default("none"),
    rewardLabel: text("reward_label"),
    qualifiedAt: timestamp("qualified_at", { withTimezone: true }),
    rewardGrantedAt: timestamp("reward_granted_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("referrals_referred_user_uidx").on(table.referredUserId),
    index("referrals_referrer_idx").on(table.referrerUserId, table.createdAt),
    check(
      "referrals_no_self_ref_check",
      sql`${table.referrerUserId} <> ${table.referredUserId}`,
    ),
    check(
      "referrals_status_check",
      sql`${table.status} IN ('attributed', 'qualified', 'reward_granted', 'rejected')`,
    ),
    check(
      "referrals_reward_type_check",
      sql`${table.rewardType} IN ('none', 'early_access_perk', 'verified_explorer_badge')`,
    ),
  ],
);

export const groupPlans = pgTable(
  "group_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    planCode: text("plan_code").notNull(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    creatorUserId: uuid("creator_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").references(() => bookings.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    note: text("note"),
    maxParticipants: integer("max_participants").notNull().default(6),
    paymentMode: text("payment_mode")
      .$type<GroupPlanPaymentMode>()
      .notNull()
      .default("individual_checkout"),
    status: text("status")
      .$type<GroupPlanStatus>()
      .notNull()
      .default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("group_plans_code_uidx").on(table.planCode),
    index("group_plans_event_idx").on(table.eventId, table.status),
    index("group_plans_creator_idx").on(table.creatorUserId, table.createdAt),
    check(
      "group_plans_max_participants_check",
      sql`${table.maxParticipants} >= 2 AND ${table.maxParticipants} <= 20`,
    ),
    check(
      "group_plans_status_check",
      sql`${table.status} IN ('open', 'locked', 'cancelled', 'completed')`,
    ),
    check(
      "group_plans_payment_mode_check",
      sql`${table.paymentMode} IN ('individual_checkout', 'host_covered')`,
    ),
  ],
);

export const groupPlanParticipants = pgTable(
  "group_plan_participants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupPlanId: uuid("group_plan_id")
      .notNull()
      .references(() => groupPlans.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    role: text("role").notNull().default("participant"),
    rsvpStatus: text("rsvp_status")
      .$type<GroupRsvpStatus>()
      .notNull()
      .default("going"),
    bookingId: uuid("booking_id").references(() => bookings.id, {
      onDelete: "set null",
    }),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("group_plan_participants_plan_user_uidx").on(
      table.groupPlanId,
      table.userId,
    ),
    index("group_plan_participants_user_idx").on(table.userId),
    check("group_plan_participants_role_check", sql`${table.role} IN ('host', 'participant')`),
    check(
      "group_plan_participants_rsvp_check",
      sql`${table.rsvpStatus} IN ('invited', 'going', 'declined', 'cancelled')`,
    ),
  ],
);

export const loyaltyBadges = pgTable(
  "loyalty_badges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeCode: text("badge_code").$type<LoyaltyBadgeCode>().notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    perkLabel: text("perk_label").notNull(),
    sourceBookingId: uuid("source_booking_id").references(() => bookings.id, {
      onDelete: "set null",
    }),
    earnedAt: timestamp("earned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("loyalty_badges_user_badge_uidx").on(
      table.userId,
      table.badgeCode,
    ),
    index("loyalty_badges_user_idx").on(table.userId, table.earnedAt),
    check(
      "loyalty_badges_code_check",
      sql`${table.badgeCode} IN ('first_checkin', 'three_experiences', 'multi_locality_explorer', 'referral_champion', 'community_group_host')`,
    ),
  ],
);

export const recentlyViewedEvents = pgTable(
  "recently_viewed_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    viewCount: integer("view_count").notNull().default(1),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("recently_viewed_user_event_uidx").on(
      table.userId,
      table.eventId,
    ),
    index("recently_viewed_user_time_idx").on(table.userId, table.lastViewedAt),
  ],
);

export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventName: text("event_name").$type<AnalyticsEventName>().notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    citySlug: text("city_slug"),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("analytics_events_name_time_idx").on(table.eventName, table.createdAt),
    index("analytics_events_city_time_idx").on(
      table.citySlug,
      table.eventName,
      table.createdAt,
    ),
    check(
      "analytics_events_name_check",
      sql`${table.eventName} IN ('auth_registered', 'referral_attributed', 'referral_qualified', 'experience_shared', 'group_plan_created', 'group_plan_joined', 'event_viewed', 'event_saved', 'booking_confirmed', 'booking_checkin', 'city_switched', 'organiser_onboarded', 'venue_onboarded')`,
    ),
  ],
);
