# DESTIVA — Local City Discovery, Experiences & Sports Platform

**Tagline:** Your City. Your Next Experience.  
**Supporting line:** Discover. Connect. Experience.

A mobile-first city discovery, community, events, digital QR ticketing, and sports turf booking web application launching in **Vijayawada**, built with **Next.js 16.5 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM**, and **PostgreSQL** (`@electric-sql/pglite` for zero-setup local development; **Supabase PostgreSQL** `ndzsxpmvtmpnzktajkys` + **Vercel** for hosted deployments).

## Production & Deployment Documentation (Sprints 5.0–5.1)

- [Live Deployment Audit](docs/LIVE_DEPLOYMENT_AUDIT.md)
- [Production Database Report (`ndzsxpmvtmpnzktajkys`)](docs/PRODUCTION_DATABASE_REPORT.md)
- [Payment Gateway & Digital QR Verification](docs/PAYMENT_AND_QR_VERIFICATION.md)
- [Deployment Guide (Vercel, GitHub, Supabase, Razorpay)](docs/DEPLOYMENT_GUIDE.md)
- [Production Environment Variables](docs/PRODUCTION_ENVIRONMENT_VARIABLES.md)
- [Release Readiness Report](docs/RELEASE_READINESS_REPORT.md)
- [GitHub Setup & Version Control Guide](docs/GITHUB_SETUP.md)
- [Supabase PostgreSQL Migration & Runbook](docs/SUPABASE_MIGRATION.md)

## Configurable Branding

Product name, logo mark, taglines, and default city are configurable via environment variables ([src/config/brand.ts](src/config/brand.ts) and [.env.example](.env.example)):

- `NEXT_PUBLIC_APP_NAME` (`DESTIVA`)
- `NEXT_PUBLIC_APP_TAGLINE` (`Your City. Your Next Experience.`)
- `NEXT_PUBLIC_APP_SUPPORTING_LINE` (`Discover. Connect. Experience.`)
- `NEXT_PUBLIC_DEFAULT_CITY_SLUG` (`vijayawada`)

## Environment Setup

1. Copy `.env.example` to `.env.local` (never commit secrets):

   ```bash
   cp .env.example .env.local
   ```

2. **Local development (default):** Leave `DATABASE_URL` and `DIRECT_URL` unset to use embedded PostgreSQL (`@electric-sql/pglite` stored at `PGLITE_DATA_DIR=./data/pglite`).
3. **Hosted Supabase PostgreSQL + Vercel:** Configure `DATABASE_URL` (Transaction Pooler `:6543`), `DIRECT_URL` (Direct/Session `:5432`), `STORAGE_DRIVER="supabase"`, `SUPABASE_SECRET_KEY`, a strong 32+ char `SESSION_SECRET`, `ENABLE_DEMO_SEED="false"`, and `PAYMENT_GATEWAY_MODE="razorpay_test"` with `PAYMENT_ALLOW_LIVE_MODE="false"`. See [docs/PRODUCTION_ENVIRONMENT_VARIABLES.md](docs/PRODUCTION_ENVIRONMENT_VARIABLES.md).

## Commands

```bash
# Start development server
npm run dev

# Drizzle Kit migration workflow (single canonical runner)
npm run db:generate   # Generate SQL migrations after schema edits
npm run db:check      # Check schema/migration consistency
npm run db:migrate    # Apply migrations to DIRECT_URL / DATABASE_URL
npm run db:seed       # Seed cities, localities, categories (and dev samples when ENABLE_DEMO_SEED=true)
npm run db:verify     # Verify all 31 tables, indexes, and row counts

# Verification
npm test              # Node.js native test runner + isolated PostgreSQL suites
npm run typecheck     # TypeScript check
npm run lint          # ESLint
npm run build         # Production Next.js build
```

## Platform Capabilities (Sprints 1–5.1)

- **Foundation, Auth & RBAC:** Scrypt password hashing, HMAC-SHA256 `HttpOnly` sessions, Supabase SSR Auth sync, same-origin CSRF checks, bounded rate limiting, self-service account deactivation (`/api/profile/deactivate`), and role enforcement (`attendee`, `organiser`, `venue_manager`, `admin`).
- **Discovery, Multi-City & Pilot Isolation:** Search & filters across Vijayawada's 11 neighbourhoods and 19 categories, pre-launch city previews (`Hyderabad`, `Guntur`, `Visakhapatnam`, `Tirupati`), Google/Apple/Mappls venue links, and strict `isDemoContent` isolation in production.
- **Organiser & Venue Command Centres:** 6-point verification onboarding (`/organiser/onboarding`), Supabase/validated 4 MB magic-byte poster uploads, fixed-date event publishing, recurring turf/court slot schedules (`/venues`), double-booking locks, moderation reports, and financial reconciliation ledgers.
- **Digital QR Ticketing & Razorpay Payments:** Atomic `FOR UPDATE` capacity locks, zero-PII AES-256-GCM opaque `DSTV1.` QR passes, single-use check-in scanner (`/organiser/events/[id]/checkin`), Razorpay Test Checkout widget + server HMAC signature verification, raw-body webhooks, and tiered refunds.
- **Growth, Compliance & Observability:** Anti-abuse opaque referrals (`DST-...`), privacy-safe group plans (`/plans/GRP-...`), consent-based notifications with retries, verified loyalty badges, HTTP security headers, redacted structured logging, and Indian policy drafts (`/legal/terms`, `/legal/privacy`, `/legal/refunds`).
