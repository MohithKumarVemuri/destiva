CREATE TABLE "analytics_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_name" text NOT NULL,
	"user_id" uuid,
	"city_slug" text,
	"entity_type" text,
	"entity_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_events_name_check" CHECK ("analytics_events"."event_name" IN ('auth_registered', 'referral_attributed', 'referral_qualified', 'experience_shared', 'group_plan_created', 'group_plan_joined', 'event_viewed', 'event_saved', 'booking_confirmed', 'booking_checkin', 'city_switched', 'organiser_onboarded', 'venue_onboarded'))
);
--> statement-breakpoint
CREATE TABLE "group_plan_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_plan_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"role" text DEFAULT 'participant' NOT NULL,
	"rsvp_status" text DEFAULT 'going' NOT NULL,
	"booking_id" uuid,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "group_plan_participants_role_check" CHECK ("group_plan_participants"."role" IN ('host', 'participant')),
	CONSTRAINT "group_plan_participants_rsvp_check" CHECK ("group_plan_participants"."rsvp_status" IN ('invited', 'going', 'declined', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "group_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_code" text NOT NULL,
	"event_id" uuid NOT NULL,
	"creator_user_id" uuid NOT NULL,
	"booking_id" uuid,
	"title" text NOT NULL,
	"note" text,
	"max_participants" integer DEFAULT 6 NOT NULL,
	"payment_mode" text DEFAULT 'individual_checkout' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "group_plans_max_participants_check" CHECK ("group_plans"."max_participants" >= 2 AND "group_plans"."max_participants" <= 20),
	CONSTRAINT "group_plans_status_check" CHECK ("group_plans"."status" IN ('open', 'locked', 'cancelled', 'completed')),
	CONSTRAINT "group_plans_payment_mode_check" CHECK ("group_plans"."payment_mode" IN ('individual_checkout', 'host_covered'))
);
--> statement-breakpoint
CREATE TABLE "loyalty_badges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"badge_code" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"perk_label" text NOT NULL,
	"source_booking_id" uuid,
	"earned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loyalty_badges_code_check" CHECK ("loyalty_badges"."badge_code" IN ('first_checkin', 'three_experiences', 'multi_locality_explorer', 'referral_champion', 'community_group_host'))
);
--> statement-breakpoint
CREATE TABLE "recently_viewed_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"view_count" integer DEFAULT 1 NOT NULL,
	"last_viewed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "referral_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "referrals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"referrer_user_id" uuid NOT NULL,
	"referred_user_id" uuid NOT NULL,
	"referral_code" text NOT NULL,
	"status" text DEFAULT 'attributed' NOT NULL,
	"reward_type" text DEFAULT 'none' NOT NULL,
	"reward_label" text,
	"qualified_at" timestamp with time zone,
	"reward_granted_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "referrals_no_self_ref_check" CHECK ("referrals"."referrer_user_id" <> "referrals"."referred_user_id"),
	CONSTRAINT "referrals_status_check" CHECK ("referrals"."status" IN ('attributed', 'qualified', 'reward_granted', 'rejected')),
	CONSTRAINT "referrals_reward_type_check" CHECK ("referrals"."reward_type" IN ('none', 'early_access_perk', 'verified_explorer_badge'))
);
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_check";--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_plan_participants" ADD CONSTRAINT "group_plan_participants_group_plan_id_group_plans_id_fk" FOREIGN KEY ("group_plan_id") REFERENCES "public"."group_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_plan_participants" ADD CONSTRAINT "group_plan_participants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_plan_participants" ADD CONSTRAINT "group_plan_participants_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_creator_user_id_users_id_fk" FOREIGN KEY ("creator_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_plans" ADD CONSTRAINT "group_plans_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loyalty_badges" ADD CONSTRAINT "loyalty_badges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loyalty_badges" ADD CONSTRAINT "loyalty_badges_source_booking_id_bookings_id_fk" FOREIGN KEY ("source_booking_id") REFERENCES "public"."bookings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recently_viewed_events" ADD CONSTRAINT "recently_viewed_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recently_viewed_events" ADD CONSTRAINT "recently_viewed_events_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referral_profiles" ADD CONSTRAINT "referral_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_user_id_users_id_fk" FOREIGN KEY ("referrer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_user_id_users_id_fk" FOREIGN KEY ("referred_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "analytics_events_name_time_idx" ON "analytics_events" USING btree ("event_name","created_at");--> statement-breakpoint
CREATE INDEX "analytics_events_city_time_idx" ON "analytics_events" USING btree ("city_slug","event_name","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "group_plan_participants_plan_user_uidx" ON "group_plan_participants" USING btree ("group_plan_id","user_id");--> statement-breakpoint
CREATE INDEX "group_plan_participants_user_idx" ON "group_plan_participants" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "group_plans_code_uidx" ON "group_plans" USING btree ("plan_code");--> statement-breakpoint
CREATE INDEX "group_plans_event_idx" ON "group_plans" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "group_plans_creator_idx" ON "group_plans" USING btree ("creator_user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "loyalty_badges_user_badge_uidx" ON "loyalty_badges" USING btree ("user_id","badge_code");--> statement-breakpoint
CREATE INDEX "loyalty_badges_user_idx" ON "loyalty_badges" USING btree ("user_id","earned_at");--> statement-breakpoint
CREATE UNIQUE INDEX "recently_viewed_user_event_uidx" ON "recently_viewed_events" USING btree ("user_id","event_id");--> statement-breakpoint
CREATE INDEX "recently_viewed_user_time_idx" ON "recently_viewed_events" USING btree ("user_id","last_viewed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "referral_profiles_code_uidx" ON "referral_profiles" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "referrals_referred_user_uidx" ON "referrals" USING btree ("referred_user_id");--> statement-breakpoint
CREATE INDEX "referrals_referrer_idx" ON "referrals" USING btree ("referrer_user_id","created_at");--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check" CHECK ("notifications"."type" IN ('booking_confirmed', 'ticket_issued', 'booking_cancelled', 'capacity_milestone', 'event_updated', 'event_cancelled', 'event_reminder', 'refund_updated', 'payment_captured', 'payment_failed', 'refund_requested', 'refund_completed', 'refund_failed', 'venue_reservation_confirmed', 'venue_reservation_cancelled', 'verification_updated', 'moderation_action', 'weekly_digest', 'reengagement_nudge', 'saved_event_update', 'referral_updated', 'group_plan_invite'));