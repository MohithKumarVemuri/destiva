# DESTIVA — Live Deployment Audit

**Audit Date:** 2026-12-07  
**Repository:** `MohithKumarVemuri/destiva` (default/current branch: `master`, prior remote HEAD `0286684`)  
**Hosted Database Target:** Supabase project `ndzsxpmvtmpnzktajkys` (`destiva`, `ap-south-1`, PostgreSQL 17)  
**Hosting Target:** Vercel (`vercel.json` configured for `bom1` Mumbai region matching `ap-south-1`)

---

## 1. Fully Working Core Application Functionality
- **App Router & SSR Guardrails:** 64 App Router pages and API routes build cleanly (`next build`), guarded by `src/proxy.ts` and `src/lib/supabase/routes.ts` plus server-side role checks (`requirePageRole`, `assertHasRole`, `assertAuthenticated`).
- **Database Schema & Migrations (`src/db/schema.ts`, `drizzle/0000..0006`):** 31 PostgreSQL tables and 115 indexes verified cleanly with Drizzle Kit. Zero PGlite-specific SQL syntax or proprietary extensions.
- **Discovery, Search & Availability:** City/locality filtering across Vijayawada's 11 neighbourhoods and 19 taxonomy categories; deterministic availability derivation without invented capacities; Google Maps, Apple Maps, and Mappls India venue links.
- **Booking Concurrency & Opaque QR Ticketing:** Transactional row-level locking (`FOR UPDATE`) prevents overselling under concurrency. Digital passes use random `DSTV1.` opaque bearer tokens hashed (SHA-256) and encrypted (AES-256-GCM) with zero PII in QR payloads, verified atomically once at venue entry.
- **Organiser, Venue & Admin Operations:** Verified-host publishing gates, cross-tenant ownership isolation, facility hourly slot reservations and closure blocks, moderation queue, financial ledger, and audit logging.
- **Growth, Compliance & Observability:** Anti-self-referral & non-monetary perk system, privacy-safe `/plans/GRP-...` social lobbies, opt-in retention controls, loyalty badges, redacted JSON structured server logging (`src/server/modules/observability/logger.ts`), security headers (`next.config.ts`), legal draft pages (`/legal/terms`, `/legal/privacy`, `/legal/refunds`), and safe account deactivation (`/api/profile/deactivate`).

## 2. Demo-Only & Test-Only Isolation
- **Seeded Demo Catalogue (`ENABLE_DEMO_SEED` + `isDemoContent` / `isDemoAccount`):**
  - Strictly gated to `ENABLE_DEMO_SEED === "true" && NODE_ENV !== "production"`.
  - When disabled (`ENABLE_DEMO_SEED="false"` or `NODE_ENV="production"`): login hides quick-fill demo accounts, `searchPublishedEvents` / `getEventBySlug` / `listPublicVenues` / `getCheckoutPageSummary` hide all `isDemoContent` records, and `createBooking` / `initiateCheckout` block booking demo listings.
  - `getGrowthAnalyticsDashboard()` (`pilotSnapshot`) isolates non-demo pilot metrics from seeded sample rows.
- **Sandbox Payment Simulator (`/api/checkout/sandbox-authorize`):**
  - Blocked (`403 SANDBOX_SIMULATOR_DISABLED`) whenever `NODE_ENV === "production"` or `PAYMENT_GATEWAY_MODE === "razorpay_test"`.

## 3. Payment & QR Architecture Status
- **QR Generation:** Programmatic SVG + PNG data-URL QR rendering (`qrcode` library, error-correction level `H`, high contrast, quiet zone `4`) overlaid separately from reusable category pass artwork; zero AI image-model calls block ticket issuance.
- **Payment Gateway (`src/server/modules/payments/`):** Supports real **Razorpay Test API** (`PAYMENT_GATEWAY_MODE="razorpay_test"`, `https://api.razorpay.com/v1/orders`, `https://checkout.razorpay.com/v1/checkout.js` modal wired in `CheckoutFlowClient`) + HMAC-SHA256 server signature verification + raw-body idempotent webhooks (`/api/webhooks/razorpay`) + live key block (`rzp_live_*` rejected unless `PAYMENT_ALLOW_LIVE_MODE="true"`).

## 4. Features Depending on External Configuration After Deployment
- **Hosted PostgreSQL Runtime (`DATABASE_URL` / `DIRECT_URL`):** Schema migrated onto Supabase `ndzsxpmvtmpnzktajkys` (31 tables, 0 user rows); Vercel requires `DATABASE_URL` (`:6543`) and `DIRECT_URL` (`:5432`) environment variables to connect (embedded PGlite is rejected in production builds).
- **Persistent Image Uploads (`STORAGE_DRIVER="supabase"`):** Local filesystem uploads fail closed on Vercel (`VERCEL === "1"`); requires `STORAGE_DRIVER="supabase"` and server-only `SUPABASE_SECRET_KEY` writing to existing `posters` bucket.
- **Transactional Emails (`RESEND_API_KEY`, `EMAIL_FROM`):** Retry logic works, but in-app inbox runs alone until Resend domain credentials are configured.
- **In-Memory Rate Limiter (`src/server/modules/auth/rate-limit.ts`):** Bounded per-worker memory pruning works cleanly for low/pilot traffic; multi-instance horizontal scaling should swap to Redis/Upstash later.

## 5. Missing / Unimplemented Scope Audited Honestly
- **Sprint 4.8 AI Assistant:** Not implemented in repository (`AI_DISCOVERY_PROVIDER="none"`); discovery and recommendations remain deterministic PostgreSQL queries.
- **Scheduled Cron Worker:** Weekly retention digest runs on `/profile` access; scheduled background dispatch requires configuring a cron caller later.

## 6. Security & Production Blockers Before Commercial Public Launch
1. Configure Vercel env vars (`DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `STORAGE_DRIVER="supabase"`, `SUPABASE_SECRET_KEY`, `ENABLE_DEMO_SEED="false"`, `PAYMENT_GATEWAY_MODE="razorpay_test"` + `rzp_test_*` keys).
2. Enable **Supabase Auth Leaked Password Protection** (`auth_leaked_password_protection` warning observed in Supabase Advisor) and add staging/production URLs to Supabase Auth Redirect URLs.
3. Obtain qualified Indian legal counsel sign-off on `/legal/terms`, `/legal/privacy`, `/legal/refunds` and publish real entity & Grievance Officer contact details.
4. Keep `PAYMENT_ALLOW_LIVE_MODE="false"` until Razorpay merchant KYC, live webhooks, and explicit launch approval are granted.
