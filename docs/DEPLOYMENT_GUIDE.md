# DESTIVA — Deployment Guide (Vercel + GitHub + Supabase + Razorpay)

**GitHub Repository:** `https://github.com/MohithKumarVemuri/destiva` (default branch: `master`)  
**Supabase Project:** `ndzsxpmvtmpnzktajkys` (`ap-south-1`, Mumbai)  
**Vercel Hosting Configuration:** `vercel.json` (`framework: "nextjs"`, `regions: ["bom1"]`, API `maxDuration: 30`)

---

## 1. GitHub CI & Branch Workflow
- `.github/workflows/ci.yml` executes automatically on pushes/PRs: `npm ci` -> `npm run db:check` -> `npm run typecheck` -> `npm run lint` -> `npm test` -> `npm run build`.
- Never commit `.env.local`, `/data/`, `/uploads/`, `/backups/`, or credentials. Only `.env.example` is tracked.
- Never force-push shared history.

## 2. Vercel Deployment Setup (Owner Authorization Steps)
1. **Import Repository in Vercel:**
   - Open [vercel.com/new](https://vercel.com/new) -> Import Git Repository `MohithKumarVemuri/destiva`.
   - Framework Preset: **Next.js** (automatically reads `vercel.json`).
   - Production Branch: `master` (or switch both GitHub default branch & Vercel Production Branch to `main` if preferred later).
   - Enable Preview Deployments for feature/PR branches.
2. **Add Environment Variables in Vercel (Production & Preview):**
   - Copy exact variables from [docs/PRODUCTION_ENVIRONMENT_VARIABLES.md](PRODUCTION_ENVIRONMENT_VARIABLES.md).
   - Keep `ENABLE_DEMO_SEED="false"` in **Production** (`"true"` optional only on isolated Preview if needed, never Production).
   - Keep `PAYMENT_GATEWAY_MODE="razorpay_test"` and `PAYMENT_ALLOW_LIVE_MODE="false"` until live launch approval.
   - Set `STORAGE_DRIVER="supabase"` and provide server-only `SUPABASE_SECRET_KEY`.
3. **Configure Supabase Auth Redirect URLs:**
   - In Supabase Dashboard (`ndzsxpmvtmpnzktajkys`) -> **Authentication -> URL Configuration**:
     - Site URL: `https://<your-vercel-domain>`
     - Redirect URLs: `https://<your-vercel-domain>/auth/callback` and `https://*.vercel.app/auth/callback` (if testing previews).
   - Enable **Leaked Password Protection** under Auth Security.
4. **Trigger Preview Deployment First, Then Smoke-Test:**
   - Verify `/api/health` returns `200 OK` with `"database": "ready"`, `"storageMode": "supabase"`, `"paymentMode": "razorpay_test"`.
   - Test Sign Up, Email Confirmation / Login, `/explore`, `/cities/vijayawada`, `/organiser/onboarding`, poster upload (`posters` bucket), Razorpay Test Checkout (`rzp_test_*`), digital QR wallet pass, `/organiser/events/[id]/checkin`, and notifications.
5. **Custom Domain & Live Payments (Requires Explicit Approval):**
   - Attach custom domain in Vercel Domains + update `NEXT_PUBLIC_APP_URL` and Supabase Site URL only after owner sign-off.

## 3. External Services & Estimated Baseline Costs
| Service | Purpose | Tier / Cost Note |
|---|---|---|
| **Vercel** | Next.js hosting, previews, Edge CDN | Hobby (`$0`/mo for non-commercial testing) -> Pro (`$20`/seat/mo required for commercial launch) |
| **Supabase (`ndzsxpmvtmpnzktajkys`)** | PostgreSQL 17, Auth, `posters` Storage | Free tier (`$0`/mo, 500 MB DB, pauses after inactivity) -> Pro (`$25`/mo recommended for launch PITR & no auto-pause) |
| **Razorpay** | INR Payments, Webhooks, Refunds | `$0` fixed fee; Test Mode free; Live India MDR ~`2%` + GST per captured transaction (0% UPI rules per RBI/PSP terms) |
| **Resend** | Transactional booking/refund emails | Free tier (`$0`/mo up to 3,000 emails/mo, 100/day) -> Pro (`$20`/mo as volume scales) |
| **Sentry / Logtail (Optional/Recommended)** | External error alerting & log retention | Free developer tiers available before commercial scale |
