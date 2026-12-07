# DESTIVA — Sprint 5.0.1 Release Readiness Report

**Date:** 2026-12-07  
**Target Environment:** Vercel (`bom1`) + Supabase (`ndzsxpmvtmpnzktajkys`, `ap-south-1`) + GitHub (`MohithKumarVemuri/destiva`)

---

## 1. Automated Verification Results (Latest Post-Edit Run)
- **Drizzle Schema & Journal Check (`npx drizzle-kit check`):** Passed cleanly (`Everything's fine`).
- **TypeScript (`tsc --noEmit`):** 0 errors (verified independently & during `next build`).
- **Automated Test Suites (`npm test` across `src/tests/*.test.ts`):** **14/14 suites, 49/49 tests passed, 0 failed, 0 skipped**:
  - Batch 1 (`db-config`, `map-links`, `supabase-auth`, `sprint1-unit`, `sprint1..sprint5`): **9 suites, 34/34 passed** (`45.5s`).
  - Batch 2 (`sprint6`, `sprint7`, `sprint9`, `sprint10`, `sprint11`): **5 suites, 15/15 passed** (`38.7s`), including new check proving simulated sandbox payments are blocked (`SANDBOX_SIMULATOR_DISABLED`) when `PAYMENT_GATEWAY_MODE="razorpay_test"`.
- **Production Build (`next build`):** Compiled **64/64** routes cleanly (`11.5s` TypeScript + `4.1s` static/partial generation).
- **Hosted Supabase Verification (`ndzsxpmvtmpnzktajkys`):**
  - Applied Drizzle migrations `0003..0006` safely (`7` total migrations synced in `drizzle.__drizzle_migrations`).
  - Verified **31/31** public tables with **`rls_enabled: true`** on all 31 tables.
  - Seeded non-demo core taxonomy (`5` cities, `23` localities, `19` categories; `0` demo users, `0` demo events).

## 2. Deployment & GitHub Sync Status
- **Hosted Supabase DB:** **Migrated & Verified** (`ndzsxpmvtmpnzktajkys`, PG 17, 31 tables, RLS enabled).
- **GitHub Synchronization:** Branch / commit push ready against `origin/master` (`https://github.com/MohithKumarVemuri/destiva.git`).
- **Vercel Preview / Production URL:** **Pending Manual Owner Vercel Connection** — Vercel CLI and Vercel account authorization are not present on this host, so **no live deployment URL can be claimed yet** until the owner connects `MohithKumarVemuri/destiva` in Vercel Dashboard with the env vars in `docs/PRODUCTION_ENVIRONMENT_VARIABLES.md`.

## 3. Manual Configuration & Remaining Launch Blockers
1. **Vercel Project Import & Secrets:** Connect `MohithKumarVemuri/destiva` in Vercel, inject `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `SUPABASE_SECRET_KEY`, `STORAGE_DRIVER="supabase"`, `ENABLE_DEMO_SEED="false"`, `PAYMENT_GATEWAY_MODE="razorpay_test"`, `PAYMENT_ALLOW_LIVE_MODE="false"`, `RAZORPAY_KEY_ID` (`rzp_test_*`), `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
2. **Vercel Preview End-to-End Verification:** Once deployed to `https://<preview>.vercel.app`, add the preview callback URL in Supabase Auth Redirect URLs and manually verify signup/login, Supabase poster upload, Razorpay Test Mode modal -> `POST /api/checkout/verify` -> digital QR pass -> organiser QR scan -> `/api/health`.
3. **Supabase Auth Security Setting:** Enable Leaked Password Protection (`auth_leaked_password_protection`) in Supabase Dashboard.
4. **Resend Email & DNS:** Configure `RESEND_API_KEY` and verified sender domain (`EMAIL_FROM`) for outbound transactional emails.
5. **Legal Counsel & Live Gateway Approval:** Obtain legal review on `/legal/terms`, `/legal/privacy`, `/legal/refunds` + Grievance Officer details, and obtain explicit owner approval + Razorpay KYC before switching off `rzp_test_*`.
