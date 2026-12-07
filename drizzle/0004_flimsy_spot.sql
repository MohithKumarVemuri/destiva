CREATE TABLE "moderation_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_user_id" uuid,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"status" text DEFAULT 'open' NOT NULL,
	"resolution_notes" text,
	"resolved_by_user_id" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moderation_reports_target_type_check" CHECK ("moderation_reports"."target_type" IN ('event', 'organizer', 'venue')),
	CONSTRAINT "moderation_reports_status_check" CHECK ("moderation_reports"."status" IN ('open', 'under_review', 'resolved', 'dismissed'))
);
--> statement-breakpoint
CREATE TABLE "venue_facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"venue_id" uuid NOT NULL,
	"name" text NOT NULL,
	"sport_or_activity" text NOT NULL,
	"surface_type" text,
	"description" text,
	"slot_duration_minutes" integer DEFAULT 60 NOT NULL,
	"price_per_slot_inr" integer DEFAULT 0 NOT NULL,
	"capacity_per_slot" integer DEFAULT 1 NOT NULL,
	"open_time" text DEFAULT '06:00' NOT NULL,
	"close_time" text DEFAULT '22:00' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_demo_content" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "venue_facilities_duration_check" CHECK ("venue_facilities"."slot_duration_minutes" >= 30 AND "venue_facilities"."slot_duration_minutes" <= 240),
	CONSTRAINT "venue_facilities_price_check" CHECK ("venue_facilities"."price_per_slot_inr" >= 0),
	CONSTRAINT "venue_facilities_capacity_check" CHECK ("venue_facilities"."capacity_per_slot" >= 1)
);
--> statement-breakpoint
CREATE TABLE "venue_reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservation_ref" text NOT NULL,
	"venue_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"user_id" uuid,
	"customer_name" text NOT NULL,
	"customer_contact" text,
	"source" text DEFAULT 'online' NOT NULL,
	"slot_date" text NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"price_inr" integer DEFAULT 0 NOT NULL,
	"payment_status" text DEFAULT 'pay_at_venue' NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"notes" text,
	"cancelled_at" timestamp with time zone,
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "venue_reservations_end_after_start_check" CHECK ("venue_reservations"."end_at" > "venue_reservations"."start_at"),
	CONSTRAINT "venue_reservations_status_check" CHECK ("venue_reservations"."status" IN ('confirmed', 'cancelled', 'completed')),
	CONSTRAINT "venue_reservations_source_check" CHECK ("venue_reservations"."source" IN ('online', 'walk_in'))
);
--> statement-breakpoint
CREATE TABLE "venue_slot_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"venue_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"reason" text DEFAULT 'maintenance' NOT NULL,
	"notes" text,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "venue_slot_blocks_end_after_start_check" CHECK ("venue_slot_blocks"."end_at" > "venue_slot_blocks"."start_at"),
	CONSTRAINT "venue_slot_blocks_reason_check" CHECK ("venue_slot_blocks"."reason" IN ('maintenance', 'temporary_closure', 'walk_in_hold', 'private_event'))
);
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_audience_check";--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_check";--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "operating_hours" jsonb DEFAULT '{"open":"06:00","close":"22:00","days":["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "cancellation_policy" text;--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "banner_url" text;--> statement-breakpoint
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_reporter_user_id_users_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_reports" ADD CONSTRAINT "moderation_reports_resolved_by_user_id_users_id_fk" FOREIGN KEY ("resolved_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_facilities" ADD CONSTRAINT "venue_facilities_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_reservations" ADD CONSTRAINT "venue_reservations_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_reservations" ADD CONSTRAINT "venue_reservations_facility_id_venue_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."venue_facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_reservations" ADD CONSTRAINT "venue_reservations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_slot_blocks" ADD CONSTRAINT "venue_slot_blocks_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_slot_blocks" ADD CONSTRAINT "venue_slot_blocks_facility_id_venue_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."venue_facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_slot_blocks" ADD CONSTRAINT "venue_slot_blocks_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "moderation_reports_status_created_idx" ON "moderation_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "moderation_reports_target_idx" ON "moderation_reports" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "venue_facilities_venue_active_idx" ON "venue_facilities" USING btree ("venue_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "venue_reservations_ref_uidx" ON "venue_reservations" USING btree ("reservation_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "venue_reservations_active_slot_uidx" ON "venue_reservations" USING btree ("facility_id","start_at","end_at") WHERE "venue_reservations"."status" = 'confirmed';--> statement-breakpoint
CREATE INDEX "venue_reservations_venue_date_idx" ON "venue_reservations" USING btree ("venue_id","slot_date");--> statement-breakpoint
CREATE INDEX "venue_reservations_facility_time_idx" ON "venue_reservations" USING btree ("facility_id","start_at","end_at");--> statement-breakpoint
CREATE INDEX "venue_reservations_user_idx" ON "venue_reservations" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "venue_slot_blocks_facility_time_idx" ON "venue_slot_blocks" USING btree ("facility_id","start_at","end_at");--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_audience_check" CHECK ("notifications"."audience" IN ('attendee', 'organiser', 'venue', 'system'));--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check" CHECK ("notifications"."type" IN ('booking_confirmed', 'ticket_issued', 'booking_cancelled', 'capacity_milestone', 'event_updated', 'event_cancelled', 'event_reminder', 'refund_updated', 'venue_reservation_confirmed', 'venue_reservation_cancelled', 'verification_updated', 'moderation_action'));