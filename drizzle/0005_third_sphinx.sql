CREATE TABLE "payment_refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"refund_ref" text NOT NULL,
	"payment_transaction_id" uuid NOT NULL,
	"booking_id" uuid NOT NULL,
	"requested_by_user_id" uuid,
	"idempotency_key" text NOT NULL,
	"gateway_refund_id" text,
	"amount_inr" integer NOT NULL,
	"amount_paise" integer NOT NULL,
	"reason" text NOT NULL,
	"policy_tier" text DEFAULT 'full_24h' NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"failure_reason" text,
	"rejection_reason" text,
	"gateway_payload_summary" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_refunds_amount_check" CHECK ("payment_refunds"."amount_inr" > 0 AND "payment_refunds"."amount_paise" > 0),
	CONSTRAINT "payment_refunds_status_check" CHECK ("payment_refunds"."status" IN ('requested', 'processing', 'completed', 'failed', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "payment_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"organizer_id" uuid NOT NULL,
	"provider" text DEFAULT 'razorpay_sandbox' NOT NULL,
	"mode" text DEFAULT 'sandbox' NOT NULL,
	"gateway_order_id" text NOT NULL,
	"gateway_payment_id" text,
	"receipt_number" text NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"base_amount_inr" integer DEFAULT 0 NOT NULL,
	"platform_fee_inr" integer DEFAULT 0 NOT NULL,
	"tax_inr" integer DEFAULT 0 NOT NULL,
	"discount_inr" integer DEFAULT 0 NOT NULL,
	"total_amount_inr" integer DEFAULT 0 NOT NULL,
	"amount_paise" integer DEFAULT 0 NOT NULL,
	"refunded_amount_inr" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'created' NOT NULL,
	"method_hint" text,
	"failure_code" text,
	"failure_reason" text,
	"verified_via" text,
	"signature_verified" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_transactions_amounts_check" CHECK ("payment_transactions"."base_amount_inr" >= 0 AND "payment_transactions"."platform_fee_inr" >= 0 AND "payment_transactions"."tax_inr" >= 0 AND "payment_transactions"."discount_inr" >= 0 AND "payment_transactions"."total_amount_inr" >= 0 AND "payment_transactions"."amount_paise" >= 0 AND "payment_transactions"."refunded_amount_inr" >= 0 AND "payment_transactions"."refunded_amount_inr" <= "payment_transactions"."total_amount_inr"),
	CONSTRAINT "payment_transactions_status_check" CHECK ("payment_transactions"."status" IN ('created', 'authorized', 'captured', 'failed', 'expired', 'partially_refunded', 'refunded')),
	CONSTRAINT "payment_transactions_mode_check" CHECK ("payment_transactions"."mode" IN ('sandbox', 'razorpay_test'))
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text DEFAULT 'razorpay' NOT NULL,
	"gateway_event_id" text NOT NULL,
	"event_type" text NOT NULL,
	"signature_valid" boolean DEFAULT false NOT NULL,
	"payload_hash" text NOT NULL,
	"related_order_id" text,
	"related_payment_id" text,
	"related_refund_id" text,
	"processing_status" text DEFAULT 'processed' NOT NULL,
	"error_message" text,
	"payload_json" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "webhook_events_processing_status_check" CHECK ("webhook_events"."processing_status" IN ('processed', 'ignored_duplicate', 'rejected_signature', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_status_check";--> statement-breakpoint
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_payment_status_check";--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_check";--> statement-breakpoint
DROP INDEX "bookings_active_user_event_uidx";--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "base_amount_inr" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "platform_fee_inr" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "tax_inr" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "discount_inr" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "receipt_number" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "checkout_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_payment_transaction_id_payment_transactions_id_fk" FOREIGN KEY ("payment_transaction_id") REFERENCES "public"."payment_transactions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_refunds" ADD CONSTRAINT "payment_refunds_requested_by_user_id_users_id_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_refunds_ref_uidx" ON "payment_refunds" USING btree ("refund_ref");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_refunds_idempotency_uidx" ON "payment_refunds" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_refunds_gateway_uidx" ON "payment_refunds" USING btree ("gateway_refund_id");--> statement-breakpoint
CREATE INDEX "payment_refunds_tx_idx" ON "payment_refunds" USING btree ("payment_transaction_id");--> statement-breakpoint
CREATE INDEX "payment_refunds_booking_idx" ON "payment_refunds" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "payment_refunds_status_idx" ON "payment_refunds" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_transactions_order_uidx" ON "payment_transactions" USING btree ("gateway_order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_transactions_payment_uidx" ON "payment_transactions" USING btree ("gateway_payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_transactions_receipt_uidx" ON "payment_transactions" USING btree ("receipt_number");--> statement-breakpoint
CREATE INDEX "payment_transactions_booking_idx" ON "payment_transactions" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "payment_transactions_user_idx" ON "payment_transactions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "payment_transactions_organizer_idx" ON "payment_transactions" USING btree ("organizer_id","created_at");--> statement-breakpoint
CREATE INDEX "payment_transactions_status_idx" ON "payment_transactions" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "webhook_events_gateway_event_uidx" ON "webhook_events" USING btree ("gateway_event_id");--> statement-breakpoint
CREATE INDEX "webhook_events_type_idx" ON "webhook_events" USING btree ("event_type","received_at");--> statement-breakpoint
CREATE INDEX "webhook_events_order_idx" ON "webhook_events" USING btree ("related_order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_active_user_event_uidx" ON "bookings" USING btree ("user_id","event_id") WHERE "bookings"."status" IN ('confirmed', 'awaiting_payment', 'pending');--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_status_check" CHECK ("bookings"."status" IN ('confirmed', 'awaiting_payment', 'pending', 'failed', 'cancelled', 'completed'));--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_payment_status_check" CHECK ("bookings"."payment_status" IN ('free', 'pending_payment', 'paid_sandbox', 'payment_failed', 'pay_at_venue', 'paid_demo', 'refund_pending', 'partially_refunded', 'refunded', 'not_required'));--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check" CHECK ("notifications"."type" IN ('booking_confirmed', 'ticket_issued', 'booking_cancelled', 'capacity_milestone', 'event_updated', 'event_cancelled', 'event_reminder', 'refund_updated', 'payment_captured', 'payment_failed', 'refund_requested', 'refund_completed', 'refund_failed', 'venue_reservation_confirmed', 'venue_reservation_cancelled', 'verification_updated', 'moderation_action'));