# DESTIVA — Cinematic Brand & Experience Redesign Report

**Live URL:** `https://destiva.vercel.app/`  
**Repository Branch:** `master`  
**Audit Reference:** `docs/BRAND_REDESIGN_AUDIT.md`

---

## 1. Visual System & Typography
- **Palette (`src/app/globals.css`):** Warm paper `#F4F1EA` primary editorial canvas (`--bg-canvas`), `#171717` primary ink (`--text-primary`), `#C65336` vermilion accent (`--accent-coral`), `#77736D` muted stone (`--text-muted`), `#D8D2C8` border (`--border-subtle`), and `#171717` dark editorial contrast sections.
- **Typography (`src/app/layout.tsx`):** `Instrument Serif` (`--font-display`) for editorial headlines and `Instrument Sans` (`--font-sans`) for navigation, body copy, forms, cards, and dashboards.
- **Logo:** Preserved the geometric D vector mark (`src/components/brand/brand-logo.tsx`) aligned to `#171717` / `#F4F1EA` / `#C65336` without swapping in unapproved raster concepts.

## 2. Motion & Dependency Evaluation
- Evaluated requested visual references (`ThreeUI`, `OtisPoll`, `Wobble`, `Heel N Crown`, `PouterBG`, `Murk`, `Sprig`, `Emnerkiri`, `Mire`, `Ember & Crumb`, `The Rotunda`, `Marea`).
- Retained **Motion for React** (`motion`) + native CSS transitions/scroll (`scroll-behavior: smooth`) rather than adding `three`, `gsap`, or `lenis` to avoid bundle bloat, mobile WebGL overhead, and scroll-hijacking conflicts. All motion respects `prefers-reduced-motion`.

## 3. First-Visit Cinematic Intro (`src/components/home/cinematic-intro.tsx`)
- Full-viewport non-blocking overlay with muted autoplay `/videos/destiva-intro.mp4`, static poster fallback (`/images/hero-vijayawada-night.jpg`), **Mute/Unmute**, and immediate **Skip intro**.
- Respects `prefers-reduced-motion` and `navigator.connection?.saveData`.
- Persists `destiva_intro_seen_v1` in `localStorage` so refreshes and subsequent visits bypass the intro.
- **Admin Preview:** Added a `"Preview first-visit intro"` link (`/?intro=1`) inside `/admin` (`src/app/admin/page.tsx`) without placing rewind buttons on the public homepage or footer.
- **Video Asset Disclosure:** `public/videos/destiva-intro.mp4` (`5,049,482` bytes) is a Google Flow (`Omni 1.2 Flash`) concept export; Google Flow applies a regional visible watermark in account settings. To replace it with final licensed footage, overwrite `public/videos/destiva-intro.mp4` (and optional `.webm`) with a compressed 8–10s 16:9 clip.

## 4. Homepage, Locality Discovery & Product Preservation
- **Navigation (`src/components/shell/app-shell-client.tsx`):** `Discover`, `Explore`, `Events`, `Sports`, `Communities` on warm paper with search icon and authenticated account dropdown (keeping Organiser, Venue, and Admin inside account navigation).
- **Hero (`src/components/home/cinematic-hero.tsx`):** Asymmetric editorial spread (`"Vijayawada, beyond the usual."`, `"Find the places, people and experiences that make your city come alive."`, **Explore experiences** + **Host an experience** CTAs, and hero film with mute/replay controls).
- **Homepage Sequence (`src/app/page.tsx`):** Distinct 8-part editorial narrative with honest Founding City Edition empty state (`0` fake listings, no repeated `"Onboarding hosts"` badges).
- **Locality Browser (`src/components/home/vijayawada-locality-browser.tsx`):** Searchable typing autocomplete across all `21` configured Vijayawada localities, removing the coordinate matrix and visible lat/lng.
- **Backend & Security Preserved:** Auth, server-side RBAC, Drizzle/Supabase schema, Razorpay test gateway (`src/server/modules/payments/gateway.ts`), and unique cryptographic QR ticketing (`src/server/modules/ticketing/qr.ts`) remain intact and verified by PGlite suites.

## 5. Modified Files (Redesign)
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/admin/page.tsx`
- `src/components/brand/brand-logo.tsx`, `src/components/shell/app-shell-client.tsx`, `src/components/shell/location-selector.tsx`
- `src/components/home/cinematic-intro.tsx`, `src/components/home/cinematic-hero.tsx`, `src/components/home/vijayawada-locality-browser.tsx`
- `src/components/notifications/header-notification-bell.tsx`, `src/components/tickets/signature-ticket-card.tsx`
- `docs/BRAND_REDESIGN_AUDIT.md`, `docs/CINEMATIC_BRAND_REDESIGN_REPORT.md`
