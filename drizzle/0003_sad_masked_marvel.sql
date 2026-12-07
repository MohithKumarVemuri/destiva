CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_ref" text NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"unit_price_inr" integer DEFAULT 0 NOT NULL,
	"total_amount_inr" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"payment_status" text DEFAULT 'free' NOT NULL,
	"attendee_name" text NOT NULL,
	"show_avatar_on_ticket" boolean DEFAULT false NOT NULL,
	"attendee_note" text,
	"cancelled_at" timestamp with time zone,
	"cancellation_reason" text,
	"confirmed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_quantity_check" CHECK ("bookings"."quantity" >= 1 AND "bookings"."quantity" <= 10),
	CONSTRAINT "bookings_status_check" CHECK ("bookings"."status" IN ('confirmed', 'pending', 'cancelled', 'completed')),
	CONSTRAINT "bookings_payment_status_check" CHECK ("bookings"."payment_status" IN ('free', 'pay_at_venue', 'paid_demo', 'refund_pending', 'refunded', 'not_required'))
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient_user_id" uuid NOT NULL,
	"audience" text DEFAULT 'attendee' NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"event_id" uuid,
	"booking_id" uuid,
	"event_title" text,
	"booking_ref" text,
	"ticket_count" integer,
	"status_label" text,
	"action_url" text,
	"dedupe_key" text,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notifications_audience_check" CHECK ("notifications"."audience" IN ('attendee', 'organiser', 'system')),
	CONSTRAINT "notifications_type_check" CHECK ("notifications"."type" IN ('booking_confirmed', 'ticket_issued', 'booking_cancelled', 'capacity_milestone', 'event_updated', 'event_cancelled', 'event_reminder', 'refund_updated'))
);
--> statement-breakpoint
CREATE TABLE "ticket_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_id" uuid,
	"event_id" uuid NOT NULL,
	"scanned_by_user_id" uuid NOT NULL,
	"method" text DEFAULT 'qr' NOT NULL,
	"outcome" text NOT NULL,
	"detail" text,
	"scanned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_checkins_method_check" CHECK ("ticket_checkins"."method" IN ('qr', 'manual')),
	CONSTRAINT "ticket_checkins_outcome_check" CHECK ("ticket_checkins"."outcome" IN ('checked_in', 'already_checked_in', 'cancelled', 'expired', 'wrong_event', 'invalid'))
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_ref" text NOT NULL,
	"booking_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"seat_index" integer DEFAULT 1 NOT NULL,
	"holder_name" text NOT NULL,
	"show_avatar_on_ticket" boolean DEFAULT false NOT NULL,
	"qr_token_hash" text NOT NULL,
	"qr_token_encrypted" text NOT NULL,
	"status" text DEFAULT 'issued' NOT NULL,
	"checked_in_at" timestamp with time zone,
	"checked_in_by_user_id" uuid,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_status_check" CHECK ("tickets"."status" IN ('issued', 'checked_in', 'cancelled', 'expired'))
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_checkins" ADD CONSTRAINT "ticket_checkins_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_checkins" ADD CONSTRAINT "ticket_checkins_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_checkins" ADD CONSTRAINT "ticket_checkins_scanned_by_user_id_users_id_fk" FOREIGN KEY ("scanned_by_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_checked_in_by_user_id_users_id_fk" FOREIGN KEY ("checked_in_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_ref_uidx" ON "bookings" USING btree ("booking_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_active_user_event_uidx" ON "bookings" USING btree ("user_id","event_id") WHERE "bookings"."status" IN ('confirmed', 'pending');--> statement-breakpoint
CREATE INDEX "bookings_user_created_idx" ON "bookings" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "bookings_event_status_idx" ON "bookings" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "notifications_recipient_unread_idx" ON "notifications" USING btree ("recipient_user_id","is_read","created_at");--> statement-breakpoint
CREATE INDEX "notifications_recipient_audience_idx" ON "notifications" USING btree ("recipient_user_id","audience","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_recipient_dedupe_uidx" ON "notifications" USING btree ("recipient_user_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "ticket_checkins_event_scanned_idx" ON "ticket_checkins" USING btree ("event_id","scanned_at");--> statement-breakpoint
CREATE INDEX "ticket_checkins_ticket_idx" ON "ticket_checkins" USING btree ("ticket_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tickets_ref_uidx" ON "tickets" USING btree ("ticket_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "tickets_qr_hash_uidx" ON "tickets" USING btree ("qr_token_hash");--> statement-breakpoint
CREATE INDEX "tickets_booking_idx" ON "tickets" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "tickets_event_status_idx" ON "tickets" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "tickets_user_idx" ON "tickets" USING btree ("user_id");