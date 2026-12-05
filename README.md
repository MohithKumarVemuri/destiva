# DESTIVA — Local City Discovery, Experiences & Sports Platform

**Tagline:** Your City. Your Next Experience.  
**Supporting line:** Discover. Connect. Experience.

A mobile-first city discovery, community, events, and sports turf booking web application launching in **Vijayawada**, built with **Next.js 16.5 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM**, and **PostgreSQL** (`@electric-sql/pglite` for zero-setup local development; **Supabase PostgreSQL** for hosted deployments).

## Configurable Branding

Product name, logo mark, taglines, and default city are configurable via environment variables ([src/config/brand.ts](file:///d:/avero/src/config/brand.ts) and [.env.example](file:///d:/avero/.env.example)):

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
3. **Hosted Supabase PostgreSQL:** Configure `DATABASE_URL` (Transaction Pooler `:6543`) and `DIRECT_URL` (Direct/Session `:5432`), set `NODE_ENV=production`, a strong 32+ char `SESSION_SECRET`, and `ENABLE_DEMO_SEED=false`. See [docs/SUPABASE_MIGRATION.md](file:///d:/avero/docs/SUPABASE_MIGRATION.md).

## Commands

```bash
# Start development server
npm run dev

# Drizzle Kit migration workflow (single canonical runner)
npm run db:generate   # Generate SQL migrations after schema edits
npm run db:check      # Check schema/migration consistency
npm run db:migrate    # Apply migrations to DIRECT_URL / DATABASE_URL
npm run db:seed       # Seed cities, localities, categories (and dev samples when ENABLE_DEMO_SEED=true)
npm run db:verify     # Verify tables, indexes, and row counts

# Verification
npm test              # Node.js native test runner + in-memory PostgreSQL
npm run typecheck     # TypeScript check
npm run lint          # ESLint
npm run build         # Production Next.js build
```

## Documentation

- [GitHub Setup & Version Control Guide](file:///d:/avero/docs/GITHUB_SETUP.md)
- [Supabase PostgreSQL Migration & Deployment Guide](file:///d:/avero/docs/SUPABASE_MIGRATION.md)

## Implemented Sprints (Sprints 1–4)

### Sprint 1 — Foundation
- Responsive application shell, configurable brand lockup, city/locality selector, and design tokens ([src/app/globals.css](file:///d:/avero/src/app/globals.css)).
- PostgreSQL relational schema and SQL migrations (`drizzle/0000_needy_screwball.sql`) for `cities`, `localities`, `categories`, `users`, `sessions`, `profiles`, `user_roles`, and `audit_logs`.
- First-party authentication (`scrypt` password hashing, HMAC-SHA256 hashed `HttpOnly` session cookies, rate limiting, same-origin CSRF checks, audit logging) and server-enforced RBAC.

### Sprint 2 — Discovery
- Schema & migrations (`drizzle/0001_great_typhoid_mary.sql`) for `organizers`, `venues`, `events`, `event_media`, and `saved_items`.
- Discovery feed (`/`), category pages (`/categories/[slug]`), marketplace search & filters (`/explore`, `GET /api/events`), experience details (`/events/[slug]`), and persistent Save/Unsave (`POST /api/saved/toggle`, `/saved`).

### Sprint 3 — Organiser Publishing
- Organiser onboarding & profile management (`/organiser/onboarding`, `drizzle/0002_curious_daredevil.sql`).
- Server-validated image poster upload (`POST /api/uploads/poster`, magic-byte checks for JPG/PNG/WebP up to 4 MB).
- Create/edit event forms and ownership-protected status workflow (`draft`, `pending_review`, `published`, `cancelled`) at `/organiser`.

### Sprint 4 — DESTIVA Brand & Design Transformation + Hosted DB Prep
- Complete **DESTIVA** visual identity (`#F7F5EF`, `#153D32`, `#18211E`, `#E66B45`, `#D5A84F`, `#E7EDE7`, `#E4E1D8`), `Sora` / `Plus Jakarta Sans` / `Inter` typography, Grid/List Explore view, Related Experiences, and distinct local Vijayawada & activity photography.
- Supabase PostgreSQL connection pooling abstraction (`prepare: false` auto-detection for `:6543`, TLS defaults, `DIRECT_URL` migration separation, `db:migrate` / `db:verify` scripts) and private GitHub repository readiness.
