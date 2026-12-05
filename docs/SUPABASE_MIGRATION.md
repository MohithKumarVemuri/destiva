# DESTIVA — Supabase PostgreSQL Migration & Deployment Guide

This document defines the canonical database architecture, migration workflow, backup procedures, and production deployment checklist for moving **DESTIVA** from local embedded PGlite to hosted **Supabase PostgreSQL**.

---

## 1. Architecture & Compatibility Summary

| Area | Current Implementation | Supabase Production Readiness |
| --- | --- | --- |
| ORM & Schema | Drizzle ORM (`src/db/schema.ts`, 13 tables) | Compatible; standard PostgreSQL DDL (`uuid`, `jsonb`, `timestamptz`, `CHECK`, `btree`) |
| Primary Key UUIDs | `gen_random_uuid()` (`defaultRandom()`) | Built-in PostgreSQL 13+ core function (supported natively on Supabase PG 15+) |
| Migrations | Drizzle SQL files in `drizzle/0000..0002` | Compatible; zero PGlite-specific SQL or extensions |
| Local Dev DB | Embedded `@electric-sql/pglite` (`./data/pglite`) | Preserved automatically when `DATABASE_URL` is unset in dev/test |
| DB Access Pattern | 100% async via `await getDb()` (`src/db/index.ts`) | Fully compatible with `postgres-js` & Supavisor pooling |
| Connection Pooling | `postgres-js` configured in `src/db/index.ts` | Auto-disables prepared statements (`prepare: false`) on `:6543` pooler, enforces TLS (`ssl: "require"`), caps pool (`max: 5`) |
| Poster Uploads | Local (`uploads/posters/`) or Supabase Storage (`STORAGE_DRIVER="supabase"`) | `posters` bucket adapter implemented in `src/server/modules/storage/supabase.ts` |

---

## 2. Canonical Migration Workflow (Drizzle Kit Only)

**Rule:** Use **Drizzle Kit** (`drizzle-kit generate`, `drizzle-kit check`, `drizzle-kit migrate`) as the **single migration runner**.  
Do **not** also run `supabase db push` or `supabase migration up` against the same database, as competing migration histories (`drizzle.__drizzle_migrations` vs `supabase_migrations.schema_migrations`) can cause schema drift.

### Connection Roles
1. **`DATABASE_URL` (Runtime Pooled Connection — Port `6543`):**
   - Uses Supabase **Transaction Pooler (Supavisor)**.
   - `src/db/index.ts` automatically sets `prepare: false`, `ssl: "require"`, and `max: 5` (configurable via `DATABASE_POOL_MAX`).
2. **`DIRECT_URL` (Migration & Admin Connection — Port `5432`):**
   - Uses Supabase **Direct** or **Session** connection (`:5432`), which supports DDL locks and prepared statements required by `drizzle-kit migrate` and `pg_dump`.
   - `drizzle.config.ts` automatically prefers `DIRECT_URL` and falls back to `DATABASE_URL`.

---

## 3. Safe Migration Plan (No Data Loss / No Reset)

Follow these steps in order when provisioning staging or production Supabase:

### Step 1 — Back up existing data (local or hosted)
- **Local PGlite check & backup:** Inspect `data/pglite` for non-demo rows before archival, and copy `data/pglite` to a safe ignored backup folder (`backups/`) if needed.
- **Hosted Supabase backup (before applying any migration):**
  ```powershell
  # Set DIRECT_URL in your shell (never commit credentials)
  mkdir backups -ErrorAction SilentlyContinue
  pg_dump "$env:DIRECT_URL" --format=custom --no-owner --no-privileges --file="backups/destiva_pre_migration_$(Get-Date -Format 'yyyyMMdd_HHmmss').dump"
  ```

### Step 2 — Verify local Drizzle migration journal consistency
```powershell
npm run db:check
```
This confirms `drizzle/meta/*.json` matches `src/db/schema.ts` with zero ungenerated schema drift.

### Step 3 — Inspect target Supabase database before migrating
Verify the target Supabase `public` schema does not contain conflicting pre-existing tables or stale `drizzle.__drizzle_migrations` entries.

### Step 4 — Apply checked-in migrations non-destructively
```powershell
# Ensure DIRECT_URL points to Supabase port 5432
npm run db:migrate
```
- Never run `drizzle-kit push --force` or `DROP SCHEMA` in staging/production.
- `drizzle-kit migrate` applies only unapplied `drizzle/*.sql` files inside transactions and records them in `drizzle.__drizzle_migrations`.

### Step 5 — Seed core taxonomy ONLY (separate from dev demo data)
Run the idempotent seed script with production flags so **only** cities, Vijayawada localities, and categories are inserted — **no demo accounts and no sample listings**:
```powershell
$env:NODE_ENV="production"
$env:ENABLE_DEMO_SEED="false"
$env:SESSION_SECRET="<strong-32+-char-secret>"
npm run db:seed
```
Expected result: `demoUsersSeeded: 0`, `demoEventsSeeded: 0`, while `citiesSeeded`, `localitiesSeeded`, and `categoriesSeeded` populate safely via `onConflictDoNothing`.

### Step 6 — Verify schema, indexes, and counts
```powershell
npm run db:verify
```
Confirms all 13 `public` tables exist, reports index count, and warns if any `is_demo_account` or `is_demo_content` rows are present in a production database.

### Step 7 — Smoke-test key database operations
With the application pointed at staging/production Supabase (or staging preview):
1. `GET /api/health` returns `200` (`{ status: "ok", database: "ready" }`).
2. `GET /api/events` returns `200` with empty/real non-demo listings.
3. Registration (`POST /api/auth/register`), sign-in (`POST /api/auth/login`), city/locality persistence (`POST /api/preferences/location`), and save/unsave (`POST /api/saved/toggle`) succeed end-to-end.

---

## 4. Backup & Recovery Runbook

- **Automated backups:** Enable Supabase Daily Backups (and Point-in-Time Recovery for production).
- **Manual pre-release logical backup:**
  ```powershell
  pg_dump "$env:DIRECT_URL" --format=custom --no-owner --no-privileges --file="backups/destiva_$(Get-Date -Format 'yyyyMMdd_HHmmss').dump"
  ```
- **Restore into a fresh recovery database (never overwrite live production directly):**
  ```powershell
  pg_restore --dbname="$env:RECOVERY_DIRECT_URL" --no-owner --no-privileges "backups/<file>.dump"
  ```
- `/backups/`, `*.dump`, `*.backup`, and `*.sql.bak` are excluded in `.gitignore`.

---

## 5. Production Deployment Checklist

Set these server environment variables in your host (Vercel / Node container / cloud service):

- `NODE_ENV="production"`
- `ENABLE_DEMO_SEED="false"`
- `DATABASE_URL` = Supabase Transaction Pooler URI (`:6543`, `?sslmode=require`)
- `DIRECT_URL` = Supabase Direct/Session URI (`:5432`, `?sslmode=require`)
- `DATABASE_AUTO_MIGRATE="false"` (migrations run via CI/deploy step `npm run db:migrate`, not inside runtime requests)
- `DATABASE_POOL_MAX="5"`
- `SESSION_SECRET` = strong random 32+ byte secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `NEXT_PUBLIC_APP_NAME="DESTIVA"`
- `NEXT_PUBLIC_APP_TAGLINE="Your City. Your Next Experience."`
- `NEXT_PUBLIC_APP_SUPPORTING_LINE="Discover. Connect. Experience."`
- `NEXT_PUBLIC_DEFAULT_CITY_SLUG="vijayawada"`
- `NEXT_PUBLIC_APP_URL="https://your-production-domain"`

### Poster Uploads (`STORAGE_DRIVER="supabase"`)
Set `STORAGE_DRIVER="supabase"`, `SUPABASE_STORAGE_BUCKET="posters"`, `NEXT_PUBLIC_SUPABASE_URL`, and server-only `SUPABASE_SECRET_KEY` (never `NEXT_PUBLIC_*`) to store uploaded posters in the Supabase Storage `posters` bucket instead of local disk (`uploads/posters/`), keeping the `POST /api/uploads/poster` API contract unchanged.
