# DESTIVA — Production Database Report (`ndzsxpmvtmpnzktajkys`)

**Database Engine:** Supabase PostgreSQL 17 (`17.12.0.002`, region `ap-south-1`, status `ACTIVE_HEALTHY`)  
**ORM / Migration Tool:** Drizzle ORM (`drizzle-orm` + `postgres-js` runtime + `drizzle-kit` canonical migrations)

---

## 1. Pre-Migration State & Audit Findings
Inspecting live Supabase project `ndzsxpmvtmpnzktajkys` prior to Sprint 5.0.1 showed:
- Only **13 Sprint-1/2 tables** existed (`drizzle/0000`, `0001`, `0002` applied cleanly in `drizzle.__drizzle_migrations`).
- Missing **18 tables** across Sprints 3–4.9 (`drizzle/0003..0006`).
- Zero user, event, organiser, venue, or booking records existed in Supabase (`0` rows across user/business tables); `cities` held 4 rows (missing `Hyderabad`) and `localities` held 10 rows (missing `Kanuru` and expansion localities).

## 2. Additive Production Migrations Applied (Zero Data Loss / Zero Reset)
All pending checked-in Drizzle SQL migrations were applied sequentially and non-destructively to `ndzsxpmvtmpnzktajkys`:
1. `drizzle_0003_bookings_notifications_ticketing` (`drizzle/0003_sad_masked_marvel.sql`): Created `bookings`, `notifications`, `ticket_checkins`, `tickets`.
2. `drizzle_0004_venues_moderation` (`drizzle/0004_flimsy_spot.sql`): Created `moderation_reports`, `venue_facilities`, `venue_reservations`, `venue_slot_blocks`; updated `venues` & `notifications` constraints.
3. `drizzle_0005_payments_refunds_webhooks` (`drizzle/0005_third_sphinx.sql`): Created `payment_refunds`, `payment_transactions`, `webhook_events`; added server fee/tax/expiry columns on `bookings`.
4. `drizzle_0006_growth_referrals_groups_loyalty` (`drizzle/0006_same_carmella_unuscione.sql`): Created `analytics_events`, `group_plan_participants`, `group_plans`, `loyalty_badges`, `recently_viewed_events`, `referral_profiles`, `referrals`.
5. `enable_rls_sprint_3_to_4_9_tables`: Enabled PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY`) on all 18 newly created tables so **31 / 31** public tables have RLS active (blocking direct browser PostgREST `anon` / `authenticated` access while server-side Drizzle connections operate safely).
6. **Drizzle Journal Sync (`drizzle.__drizzle_migrations`):** Recorded exact SHA-256 hashes and `when` timestamps from `drizzle/meta/_journal.json` (`7` total migrations synced cleanly).
7. **Non-Demo Core Taxonomy Seed Only:** Inserted `Hyderabad` (`is_active = false`), Vijayawada locality `Kanuru`, and pre-launch expansion neighbourhoods for `Guntur` (`3`), `Visakhapatnam` (`4`), and `Hyderabad` (`5`) via idempotent `ON CONFLICT DO NOTHING`. Zero demo accounts and zero sample events were migrated to Supabase.

## 3. Verified Post-Migration Counts on `ndzsxpmvtmpnzktajkys`
- **Public Tables Verified:** `31 / 31` (`rls_enabled: true` on every table)
- **`drizzle.__drizzle_migrations` Count:** `7`
- **`cities`:** `5` (`vijayawada` active; `hyderabad`, `guntur`, `visakhapatnam`, `tirupati` pre-launch inactive)
- **`localities`:** `23` (`vijayawada`: 11, `hyderabad`: 5, `visakhapatnam`: 4, `guntur`: 3, `tirupati`: 0)
- **`categories`:** `19`
- **Users / Events / Bookings:** `0` (clean slate ready for real pilot onboarding)
- **Storage Bucket (`storage.buckets`):** `posters` (`public: true`) present and ready for `STORAGE_DRIVER="supabase"`.

## 4. Connection Pooling & PGlite Isolation Rules
- **Hosted Runtime (`DATABASE_URL`):** Uses Supabase Supavisor **Transaction Pooler (port `6543`, `?sslmode=require`)**. `src/db/index.ts` auto-detects `:6543` / `pooler.supabase.*` and configures `prepare: false`, `ssl: "require"`, and `max: 5`.
- **Direct Migrations (`DIRECT_URL`):** Uses Supabase **Direct Connection (port `5432`, `?sslmode=require`)** for `npm run db:migrate` and `pg_dump` backups.
- **Production PGlite Guard:** `src/db/index.ts` refuses to boot with embedded PGlite whenever `NODE_ENV === "production"` and `DATABASE_URL` is unset.

## 5. Supabase Advisors Still Requiring Dashboard Action
- **Supabase Security Advisor (`auth_leaked_password_protection`):** Turn on Leaked Password Protection in Supabase Dashboard -> Authentication -> Providers / Security.
- **Supabase Performance Advisor (`unindexed_foreign_keys`):** Noted 4 optional covering indexes (`events.venue_id`, `profiles.locality_id`, `user_roles.granted_by`, `venues.locality_id`) for future additive Drizzle migration if query profiles show table scans as volume grows.
