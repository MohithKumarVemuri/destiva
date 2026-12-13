# DESTIVA — Sprint 5.0.4 Manual Browser QA Audit & Bug Register

**Audited Live URL:** `https://destiva.vercel.app/` (`master` prior to Sprint 5.0.2–5.0.4 merge)  
**Test Account:** `mohithkumarvemuri@gmail.com` (`attendee`, `organiser`, `venue_manager`, `admin`)  
**Viewports Tested:** `1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800` (`55` automated browser checks + interactive form & upload reproduction; baseline artifacts in `sprint-5-0-4-before/`)

---

| ID | Route & Component | Viewport(s) | Root Cause | Severity | Status |
| --- | --- | --- | --- | --- | --- |
| **BUG-01** | `/organiser/events/new` (`eventWriteSchema` + `event-form.tsx`) | All | `STORAGE_DRIVER=supabase` returns `https://ndzsxpmvtmpnzktajkys.supabase.co/storage/v1/object/public/posters/<uuid>.png`, which rendered in preview (`6fcc2ed5-b370-43d2-9a75-7dae52b05787.png`), then failed `eventWriteSchema` on submit (`"Poster must be uploaded or chosen from valid assets."`); also lacked `uploadingPoster` submit lock and pre-upload MIME/size checks. | **P1 Blocker** | **Fixed in branch** (requires Vercel Preview verify) |
| **BUG-02** | Global Header (`app-shell-client.tsx`) | `1440`, `1280` | On live `master`, inline role pills (`Organiser`, `Venue`, `Admin`), `Sign out`, and city selector overlapped `Vijayawada ⌄` into `Discover`, truncated `Mohith Kumar V...`, and wrapped `Sign out` to 2 lines. | **P2** | **Fixed in branch** (Account & Workspaces dropdown + `max-w-[120px] truncate`) |
| **BUG-03** | Homepage & Footer (`cinematic-hero.tsx`, `vijayawada-atlas.tsx`, `app-shell-client.tsx`, `cities/[slug]`, `editorial-media.ts`) | All | Raw coordinates (`16.5062° N · 80.6480° E`, `16.4998° N, 80.6545° E`) rendered publicly across all 11 routes on `master`. | **P2** | **Fixed in branch** (replaced with readable Vijayawada locality names; internal coords preserved) |
| **BUG-04** | Homepage Below-Fold (`motion/primitives.tsx`) | `1440`, `390` | `Reveal` / `StaggerGrid` mounted at `opacity: 0` on `master`, leaving large blank sections below the empty-state card before scroll. | **P2** | **Fixed in branch** (sections mount at `opacity: 1`) |
| **BUG-05** | `/organiser/events/new` & `/explore` (`event-form.tsx`, `explore-filters.tsx`, `localities`) | All | Vijayawada had only `11` seeded localities (`23` across all 5 cities) inside a static `<select>` with no search, fuzzy match, or `"Other location"` option. | **P1** | **Fixed & DB Applied** (`21` Vijayawada localities in Supabase + `LocalityAutocomplete`) |
| **BUG-06** | `/admin` (`admin/page.tsx`, `admin-workspace-tabs.tsx`, `admin-user-management.tsx`, `admin-platform-settings.tsx`) | All | On `master`, `/admin` stacked all moderation/finance/growth cards into a single long scroll without User Management or Platform Settings locality management. | **P2** | **Fixed in branch** (5 crisp workspace tabs covering all 7 Admin domains) |
| **BUG-07** | Homepage Entry (`cinematic-intro.tsx`) | All | `master` has `<video>` absent (`hasVideo: false`). Branch adds non-blocking `CinematicIntro` supporting `/videos/destiva-intro.mp4` + `.webm`, Skip, Mute, and static fallback. | **P2** | **Requires owner-supplied MP4/WebM asset** |
| **BUG-08** | Brand Logo (`brand-logo.tsx`) | All | Current geometric `D` mark requires owner approval of new Gemini Nano Banana emblem variations before replacing production logo/favicon/ticket marks. | **P3** | **Awaiting owner selection** (3 concepts generated) |
