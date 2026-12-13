# DESTIVA — Sprint 5.0.4 Release Report

**Branch:** `sprint-5-0-4-qa-stabilisation`  
**Base Infrastructure:** Next.js App Router, Supabase PostgreSQL (`ndzsxpmvtmpnzktajkys`), Drizzle ORM, Vercel, Razorpay Test Mode

---

## 1. Resolution Status Summary

| Workstream | Status | Evidence |
| --- | --- | --- |
| **Poster Upload & Publishing Bug** | **Fixed & Automated-Tested** (requires Vercel Preview browser verify) | `eventWriteSchema` validates Supabase Storage URLs against configured host & bucket; `event-form.tsx` enforces MIME/size + upload lock. Tested in `sprint504-upload-locality.test.ts`. |
| **Vijayawada Localities & Autocomplete** | **Fixed, DB Migrated & Verified** | Applied additive Supabase migration (`11 → 21` Vijayawada localities, `33` platform total); built `LocalityAutocomplete` with fuzzy matching (`Pata`, `Gunn`, `Benz`) + `"Other location"`. |
| **Public Coordinate Removal** | **Fixed in Branch** | Removed public `° N, ° E` strings from Hero, Atlas, Footer, Cities, and Editorial media while keeping internal coords for maps. |
| **Header & Admin Dashboard UX** | **Fixed in Branch** | Account & Workspaces dropdown eliminates overlap; `/admin` organised into 5 tabs across all 7 Admin sections. |
| **Security, RBAC & Supabase RLS** | **Verified** | `31/31` tables RLS-enabled (`31` policies + `private.*` helpers); `sprint503-security-rbac-qr.test.ts` passes all negative role/QR tests. |
| **Brand Logo Redesign (Phase 8)** | **3 Concepts Generated — Awaiting Owner Approval** | Generated `destiva_logo_v1_portal_d`, `v2_pin_d`, `v3_atlas_d` for owner selection. |
| **Cinematic Intro Video (Phase 9)** | **Component Ready — Requires Owner Video Asset** | `CinematicIntro` supports `/videos/destiva-intro.mp4` + fallback; awaiting owner-supplied Veo/Flow clip. |
