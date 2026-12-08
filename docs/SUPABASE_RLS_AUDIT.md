# DESTIVA — Supabase RLS Policy Audit (All 31 Tables)

**Project:** `ndzsxpmvtmpnzktajkys` (`ap-south-1`, PostgreSQL `17.12`)  
**Migrations Applied:** `sprint_5_0_3_least_privilege_rls`, `sprint_5_0_3_private_rls_helpers`  
**Verified Totals:** `31 / 31` tables have `rowsecurity = true`; `31` explicit policies across `public.*`; helper functions `destiva_is_admin()`, `destiva_is_event_owner(uuid)`, and `destiva_is_venue_owner(uuid)` placed in `private` schema (not exposed via `/rest/v1/rpc/`).

---

## 1. Table-by-Table Policy Audit

| # | Table | RLS Enabled | `anon` Access | `authenticated` User / Host Policy | Admin Access |
| --- | --- | --- | --- | --- | --- |
| 1 | `cities` | `true` | `SELECT` active only | `SELECT` active only | Full |
| 2 | `localities` | `true` | `SELECT` active only | `SELECT` active only | Full |
| 3 | `categories` | `true` | `SELECT` active only | `SELECT` active only | Full |
| 4 | `organizers` | `true` | `SELECT` verified & non-demo only | `SELECT` verified/non-demo or `owner_user_id = auth.uid()`; `UPDATE` own only | Full |
| 5 | `events` | `true` | `SELECT` published/full & non-demo only | `SELECT` public non-demo or own organiser's events | Full |
| 6 | `event_media` | `true` | `SELECT` media of visible events | `SELECT` media of visible or owned events | Full |
| 7 | `venues` | `true` | `SELECT` verified & non-demo only | `SELECT` verified/non-demo or owned venues | Full |
| 8 | `venue_facilities` | `true` | `SELECT` active/non-demo on verified venues | `SELECT` public or owned venue facilities | Full |
| 9 | `venue_slot_blocks` | `true` | **Denied** | `SELECT` owned venue blocks only | Full |
| 10 | `venue_reservations` | `true` | **Denied** | `SELECT` own (`user_id = auth.uid()`) or owned venue | Full |
| 11 | `users` | `true` | **Denied** | `SELECT` own (`id = auth.uid()`) only | Full |
| 12 | `profiles` | `true` | **Denied** | `SELECT`/`UPDATE` own (`user_id = auth.uid()`) only | Full |
| 13 | `user_roles` | `true` | **Denied** | `SELECT` own (`user_id = auth.uid()`) only | Full |
| 14 | `sessions` | `true` | **Denied** | **Denied** (0 policies — server-only) | Server-only |
| 15 | `bookings` | `true` | **Denied** | `SELECT` own (`user_id = auth.uid()`) or own event | Full |
| 16 | `tickets` | `true` | **Denied** | `SELECT` own (`user_id = auth.uid()`) or own event | Full |
| 17 | `ticket_checkins` | `true` | **Denied** | `SELECT` own event check-ins only | Full |
| 18 | `payment_transactions` | `true` | **Denied** | `SELECT` own or own event transactions | Full |
| 19 | `payment_refunds` | `true` | **Denied** | `SELECT` own booking/request or own event refunds | Full |
| 20 | `webhook_events` | `true` | **Denied** | **Denied** (0 policies — server-only) | Server-only |
| 21 | `notifications` | `true` | **Denied** | `ALL` own (`recipient_user_id = auth.uid()`) | Full |
| 22 | `saved_items` | `true` | **Denied** | `ALL` own (`user_id = auth.uid()`) | Full |
| 23 | `recently_viewed_events` | `true` | **Denied** | `ALL` own (`user_id = auth.uid()`) | Full |
| 24 | `referral_profiles` | `true` | **Denied** | `SELECT` own (`user_id = auth.uid()`) | Full |
| 25 | `referrals` | `true` | **Denied** | `SELECT` where `referrer_user_id` or `referred_user_id = auth.uid()` | Full |
| 26 | `loyalty_badges` | `true` | **Denied** | `SELECT` own (`user_id = auth.uid()`) | Full |
| 27 | `moderation_reports` | `true` | **Denied** | `SELECT` own submitted reports (`reporter_user_id = auth.uid()`) | Full |
| 28 | `group_plans` | `true` | **Denied** | `SELECT` creator or joined participant only | Full |
| 29 | `group_plan_participants` | `true` | **Denied** | `SELECT` self or plan creator only | Full |
| 30 | `audit_logs` | `true` | **Denied** | **Denied** for regular users | `SELECT` Admin only |
| 31 | `analytics_events` | `true` | **Denied** | **Denied** for regular users | `SELECT` Admin only |

---

## 2. Live Postgres Role Verification & Security Advisor Check

Executed against live Supabase PostgreSQL (`ndzsxpmvtmpnzktajkys`):
- **`SET LOCAL ROLE anon`:** `public.users` count = `0`, `public.audit_logs` count = `0`, `public.cities` count > `0`.
- **`SET LOCAL ROLE authenticated` (regular attendee `994714ae-...`):** `public.users` count = `1` (own row only), `public.audit_logs` count = `0`, `public.sessions` count = `0`.
- **`SET LOCAL ROLE authenticated` (admin `1196ac52-...`):** `public.users` count >= `2`, `public.audit_logs` count > `0`.
- **Supabase `get_advisors` (`type="security"`):**
  - `0` exposed `SECURITY DEFINER` RPC functions (`private.*` schema hides helpers from `/rest/v1/rpc/`).
  - `2` intentional `INFO` notices on `sessions` & `webhook_events` (zero PostgREST policies = server-only).
  - `1` `WARN`: `auth_leaked_password_protection` (HaveIBeenPwned check is a Supabase Dashboard Auth toggle to enable before public commercial launch).
