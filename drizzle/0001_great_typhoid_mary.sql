CREATE TABLE "event_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"storage_path" text NOT NULL,
	"alt_text" text,
	"media_type" text DEFAULT 'gallery' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"summary" text NOT NULL,
	"description" text NOT NULL,
	"category_id" uuid NOT NULL,
	"subcategory_id" uuid,
	"event_type" text DEFAULT 'one_time' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"venue_id" uuid,
	"venue_name" text NOT NULL,
	"address" text NOT NULL,
	"city_id" uuid NOT NULL,
	"locality_id" uuid,
	"latitude" double precision,
	"longitude" double precision,
	"map_url" text,
	"indoor_outdoor" text DEFAULT 'unspecified' NOT NULL,
	"price_mode" text DEFAULT 'free' NOT NULL,
	"price_amount_inr" integer,
	"fee_notes" text,
	"capacity" integer,
	"registered_count" integer DEFAULT 0 NOT NULL,
	"capacity_reliable" boolean DEFAULT false NOT NULL,
	"availability_mode" text DEFAULT 'enquiry_only' NOT NULL,
	"registration_open_at" timestamp with time zone,
	"registration_close_at" timestamp with time zone,
	"age_restriction" text,
	"eligibility_notes" text,
	"included_items" text,
	"what_to_bring" text,
	"rules_and_safety" text,
	"accessibility_details" text,
	"cancellation_policy" text,
	"cancellation_reason" text,
	"support_contact" text,
	"poster_url" text,
	"is_demo_content" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_type_check" CHECK ("events"."event_type" IN ('one_time', 'recurring', 'sports_slot', 'tournament', 'class_workshop', 'meetup', 'party', 'drive', 'other')),
	CONSTRAINT "events_status_check" CHECK ("events"."status" IN ('draft', 'pending_review', 'published', 'full', 'cancelled', 'completed', 'rejected', 'archived')),
	CONSTRAINT "events_price_mode_check" CHECK ("events"."price_mode" IN ('free', 'paid', 'enquiry')),
	CONSTRAINT "events_availability_mode_check" CHECK ("events"."availability_mode" IN ('instant', 'request_only', 'enquiry_only')),
	CONSTRAINT "events_indoor_outdoor_check" CHECK ("events"."indoor_outdoor" IN ('indoor', 'outdoor', 'hybrid', 'unspecified')),
	CONSTRAINT "events_price_non_negative_check" CHECK ("events"."price_amount_inr" IS NULL OR "events"."price_amount_inr" >= 0),
	CONSTRAINT "events_capacity_non_negative_check" CHECK ("events"."capacity" IS NULL OR "events"."capacity" >= 0),
	CONSTRAINT "events_registered_non_negative_check" CHECK ("events"."registered_count" >= 0),
	CONSTRAINT "events_end_after_start_check" CHECK ("events"."end_at" >= "events"."start_at")
);
--> statement-breakpoint
CREATE TABLE "organizers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"organizer_type" text DEFAULT 'community' NOT NULL,
	"contact_email" text,
	"contact_phone" text,
	"website_url" text,
	"city_id" uuid,
	"operating_area" text,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"is_demo_content" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizers_verification_status_check" CHECK ("organizers"."verification_status" IN ('unverified', 'submitted', 'under_review', 'verified', 'rejected', 'suspended'))
);
--> statement-breakpoint
CREATE TABLE "saved_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"item_type" text NOT NULL,
	"item_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_items_item_type_check" CHECK ("saved_items"."item_type" IN ('event', 'venue'))
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"address" text NOT NULL,
	"city_id" uuid NOT NULL,
	"locality_id" uuid,
	"latitude" double precision,
	"longitude" double precision,
	"map_url" text,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"contact_email" text,
	"contact_phone" text,
	"amenities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_demo_content" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "venues_verification_status_check" CHECK ("venues"."verification_status" IN ('unverified', 'submitted', 'under_review', 'verified', 'rejected', 'suspended'))
);
--> statement-breakpoint
ALTER TABLE "event_media" ADD CONSTRAINT "event_media_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_subcategory_id_categories_id_fk" FOREIGN KEY ("subcategory_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_locality_id_localities_id_fk" FOREIGN KEY ("locality_id") REFERENCES "public"."localities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizers" ADD CONSTRAINT "organizers_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_items" ADD CONSTRAINT "saved_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_locality_id_localities_id_fk" FOREIGN KEY ("locality_id") REFERENCES "public"."localities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_media_event_sort_idx" ON "event_media" USING btree ("event_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "events_slug_uidx" ON "events" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "events_city_status_start_idx" ON "events" USING btree ("city_id","status","start_at");--> statement-breakpoint
CREATE INDEX "events_category_idx" ON "events" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "events_subcategory_idx" ON "events" USING btree ("subcategory_id");--> statement-breakpoint
CREATE INDEX "events_locality_idx" ON "events" USING btree ("locality_id");--> statement-breakpoint
CREATE INDEX "events_organizer_idx" ON "events" USING btree ("organizer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizers_slug_uidx" ON "organizers" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "organizers_owner_idx" ON "organizers" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "organizers_city_verification_idx" ON "organizers" USING btree ("city_id","verification_status");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_items_user_item_uidx" ON "saved_items" USING btree ("user_id","item_type","item_id");--> statement-breakpoint
CREATE INDEX "saved_items_user_created_idx" ON "saved_items" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "venues_slug_uidx" ON "venues" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "venues_organizer_idx" ON "venues" USING btree ("organizer_id");--> statement-breakpoint
CREATE INDEX "venues_city_locality_idx" ON "venues" USING btree ("city_id","locality_id");