# DESTIVA — Production Environment Variables

Configure these keys in **Vercel Project Settings -> Environment Variables**. Never commit real values to Git or prefix server secrets with `NEXT_PUBLIC_`.

| Variable | Exposure | Required (Prod) | Recommended Value / Format | Purpose |
|---|---|---|---|---|
| `NODE_ENV` | Server | Yes (Vercel sets automatically) | `production` | Disables local PGlite & sandbox simulator |
| `NEXT_PUBLIC_APP_NAME` | Browser + Server | Yes | `DESTIVA` | Platform display name |
| `NEXT_PUBLIC_APP_TAGLINE` | Browser + Server | Yes | `Your City. Your Next Experience.` | Metadata & onboarding copy |
| `NEXT_PUBLIC_APP_SUPPORTING_LINE` | Browser + Server | Yes | `Discover. Connect. Experience.` | Footer & editorial tagline |
| `NEXT_PUBLIC_DEFAULT_CITY_SLUG` | Browser + Server | Yes | `vijayawada` | Default active launch city |
| `NEXT_PUBLIC_APP_URL` | Browser + Server | Yes | `https://<your-vercel-domain>` | Canonical origin & CSRF origin allowlist fallback |
| `DATABASE_URL` | **Server Only** | **Yes** | `postgresql://postgres.ndzsxpmvtmpnzktajkys:<DB_PASSWORD>@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require` | Runtime Supavisor pooled PostgreSQL (`prepare=false`, `max=5`) |
| `DIRECT_URL` | **Server Only** | Yes (for CLI migrations/backups) | `postgresql://postgres:<DB_PASSWORD>@db.ndzsxpmvtmpnzktajkys.supabase.co:5432/postgres?sslmode=require` | Direct Postgres DDL & `pg_dump` connection |
| `DATABASE_AUTO_MIGRATE` | Server | Yes | `false` | Keeps runtime serverless requests free of DDL locks |
| `DATABASE_POOL_MAX` | Server | Optional | `5` | Connection pool ceiling per serverless worker |
| `SESSION_SECRET` | **Server Only** | **Yes** | Random 64-char hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) | HMAC session hashing + AES-256-GCM ticket token encryption |
| `SESSION_TTL_DAYS` | Server | Optional | `14` | Session expiration lifetime (1..90) |
| `ENABLE_DEMO_SEED` | Server | Yes | `false` | Disables all sample listings and `@destiva.local` demo login helpers |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + Server | **Yes** | `https://ndzsxpmvtmpnzktajkys.supabase.co` | Supabase project API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser + Server | **Yes** | `sb_publishable_...` | Public publishable key for Supabase SSR Auth |
| `SUPABASE_SECRET_KEY` | **Server Only** | **Yes** | `sb_secret_...` | Required for server-side uploads to Supabase `posters` bucket |
| `STORAGE_DRIVER` | Server | **Yes** | `supabase` | Replaces ephemeral local `./uploads` on Vercel |
| `SUPABASE_STORAGE_BUCKET` | Server | Yes | `posters` | Existing public storage bucket on `ndzsxpmvtmpnzktajkys` |
| `PAYMENT_GATEWAY_MODE` | Server | **Yes** | `razorpay_test` | Activates official Razorpay Test Mode API + checkout widget |
| `PAYMENT_ALLOW_LIVE_MODE` | Server | **Yes** | `false` | Prevents accidental live INR charges (`rzp_live_*` rejected while `false`) |
| `RAZORPAY_KEY_ID` | Server -> Checkout keyId | **Yes** (for paid test) | `rzp_test_...` | Razorpay Test API Key ID |
| `RAZORPAY_KEY_SECRET` | **Server Only** | **Yes** | `<razorpay-test-secret>` | Server order creation, refund API & HMAC signature check |
| `RAZORPAY_WEBHOOK_SECRET` | **Server Only** | **Yes** | `<razorpay-webhook-secret>` | Verifies `X-Razorpay-Signature` on `/api/webhooks/razorpay` |
| `PAYMENT_PLATFORM_FEE_BPS` | Server | Optional | `0` | Basis points platform fee (0..2000) |
| `PAYMENT_TAX_ON_FEE_BPS` | Server | Optional | `0` | GST on platform fee in basis points |
| `CHECKOUT_HOLD_MINUTES` | Server | Optional | `15` | Payment hold expiry window before seats release |
| `RESEND_API_KEY` | **Server Only** | Recommended | `re_...` | Enables transactional booking/cancellation/refund email retries |
| `EMAIL_FROM` | Server | Recommended | `DESTIVA <noreply@your-verified-domain>` | Verified Resend sender identity |
