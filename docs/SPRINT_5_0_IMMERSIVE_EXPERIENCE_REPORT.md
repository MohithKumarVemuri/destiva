# DESTIVA — SPRINT 5.0: IMMERSIVE WEB EXPERIENCE & MOTION REDESIGN REPORT

**Branch:** `sprint-5-0-4-qa-stabilisation`  
**Live Production URL (Master):** `https://destiva.vercel.app/`  
**Repository:** `https://github.com/MohithKumarVemuri/destiva`

---

## 1. Immersive Homepage & Hero (`CinematicHero`)
- Updated `src/components/home/cinematic-hero.tsx` with full-viewport framing (`min-h-[82vh]`), scroll-driven parallax (`useScroll` / `useTransform`), and a pointer-tracked atmospheric glow (`useMotionValue` / `useSpring` / `useMotionTemplate`) disabled when `prefers-reduced-motion` is active.
- Updated hero messaging to `"Vijayawada, there's more to experience."` (with locality-aware variant when a Vijayawada locality is selected) and `"Discover. Connect. Experience."`.
- Added prominent primary **Explore Experiences** (`/explore`) and secondary **Host an Experience** (`/organiser/onboarding`) CTAs alongside the search & date command bar and a subtle scroll indicator.
- Removed hardcoded public-facing raw coordinates (`16.5062° N · 80.6480° E`) from both `src/components/home/cinematic-hero.tsx` and the footer in `src/components/shell/app-shell-client.tsx`, replacing them with readable Vijayawada context (`Krishna Riverfront · Pilot Launch` / `Krishna Riverfront · Vijayawada`).

## 2. Cinematic Introduction & Video Asset Brief (`CinematicIntro`)
- Updated `src/components/home/cinematic-intro.tsx` with a 5-scene sequence (~7.35s total):
  1. `awakening` (1100ms): Near-black `#101114` canvas with an animated illuminated horizon line sweeping across the frame.
  2. `riverfront` (1450ms): Prakasam Barrage & Krishna River at dusk.
  3. `experiences` (1550ms): Sports turfs, live music, and local circles.
  4. `wordmark` (1250ms): `DESTIVA` brand reveal.
  5. `tagline` (2000ms): `"Your City. Your Next Experience."` / `"Discover. Connect. Experience."`.
- Preserved non-blocking overlay behaviour (homepage renders underneath for SEO), visible **Skip intro** control, **Mute/Unmute** control (never autoplays audio), `prefers-reduced-motion` auto-skip, `localStorage` first-visit memory (`destiva_intro_seen_v1`), and added a **Replay intro** button in the global footer (`src/components/shell/app-shell-client.tsx`) wired to `window` event `destiva:replay-intro` (and `/?intro=1` from sub-routes).
- **Video Asset Status (Honest Disclosure):** No MP4/WebM video file has been supplied yet at `public/videos/destiva-intro.mp4` / `.webm`. `CinematicIntro` automatically falls back to high-resolution photographic scenes until an owner-approved video clip is placed at `public/videos/destiva-intro.mp4` and `.webm`.
- **Production Video Brief (for Google Flow / Veo):**
  - **Duration:** 6–7 seconds, 16:9 master (1920x1080 H.264 MP4 <= 3.5 MB + VP9 WebM <= 2.5 MB, no audio track or muted default), static poster `/images/hero-vijayawada-night.jpg`.
  - **Shots:** (0–1.2s) Near-black `#101114` frame with warm vermilion `#E64A19` light streak -> (1.2–3.0s) Aerial twilight push over Krishna River & Prakasam Barrage -> (3.0–5.0s) Quick match-cuts of floodlit box-cricket turf, acoustic courtyard guitar, and evening social cafe -> (5.0–7.0s) Clean dark negative space for overlay wordmark (no baked-in AI text or logos).

## 3. Reusable Motion & Spatial Discovery Browser
- Built `src/components/home/discovery-lanes-browser.tsx` and wired it into `src/app/page.tsx` directly below `CinematicHero`.
- Covers **What's On**, **Music & Nightlife**, **Sports**, **Karaoke**, **Communities**, and **Weekend Experiences** using `EDITORIAL_VISUALS`, `SpatialTiltCard`, horizontal snap scrolling, desktop pointer-drag scrolling, category quick-jump tabs, and real database counts (never fabricated listings or metrics).

## 4. Smooth Scrolling & Selective Motion Evaluation
- **Lenis Evaluation:** Evaluated Lenis and intentionally kept native CSS/browser scrolling paired with Motion `useScroll`/`useTransform`. This avoids adding a scroll-hijacking library or bundle weight, preserves native mobile touch inertia and browser back/forward scroll restoration, and eliminates ScrollTrigger/Lenis lifecycle conflicts.
- Motion and 3D tilt (`SpatialTiltCard`) are kept selective to discovery/editorial surfaces; checkout, organiser, venue, and admin workflows remain distraction-free, and QR tickets retain sharp, unobstructed server-generated QR codes.

## 5. Design System Alignment (`src/app/globals.css`)
- Aligned core design tokens to the Sprint 5.0 foundation palette:
  - Carbon charcoal: `--surface-midnight: #101114`, `--brand-primary: #101114`, `--text-primary: #101114`
  - Warm ivory: `--surface-cloud: #F5F3EE`, `--bg-canvas: #F5F3EE`, `--text-on-dark: #F5F3EE`
  - Urban vermilion: `--accent-coral: #E64A19`, `--accent-coral-hover: #D44012`

## 6. Performance & Accessibility
- Below-the-fold editorial imagery uses responsive `sizes` and `next/image`; heavy 3D libraries (`three`) were not added to keep bundle size lean.
- All motion components (`CinematicIntro`, `CinematicHero`, `DiscoveryLanesBrowser`, `SpatialTiltCard`) check `useReducedMotion()` and disable parallax/tilt/intro autoplay when reduced motion is preferred.
- Interactive controls preserve keyboard focusability, semantic `role="tablist"` / `role="tab"` / `aria-selected` attributes, and accessible contrast against `#101114`.

## 7. Modified & Added Files (Sprint 5.0.4 + Sprint 5.0)
- `src/app/globals.css`
- `src/app/page.tsx`
- `src/components/home/cinematic-intro.tsx`
- `src/components/home/cinematic-hero.tsx`
- `src/components/home/discovery-lanes-browser.tsx` (new)
- `src/components/shell/app-shell-client.tsx`
- `src/components/events/explore-filters.tsx`
- `src/components/organiser/event-form.tsx`
- `src/components/ui/locality-autocomplete.tsx` (new)
- `src/lib/location/locality-match.ts` (new)
- `src/db/seed.ts`
- `src/server/modules/organiser/service.ts`
- `src/tests/sprint1.test.ts`, `src/tests/sprint9.test.ts`, `src/tests/sprint10.test.ts`, `src/tests/sprint504-upload-locality.test.ts` (new)

## 8. Remaining Blockers / Manual Owner Approvals
1. **Logo Selection:** Three logo concepts (`destiva_logo_v1_portal_d_1796751150972.jpg`, `destiva_logo_v2_pin_d_1796751242223.jpg`, `destiva_logo_v3_atlas_d_1796751221657.jpg`) are generated in the conversation artifacts directory and await owner approval before replacing `BrandLogo` / favicons.
2. **Supplied Intro Video Asset:** `public/videos/destiva-intro.mp4` and `.webm` are optional until the owner supplies an approved Veo/Flow render; photographic fallback is active in production.
3. **Production Deployment:** Merge `sprint-5-0-4-qa-stabilisation` into `master` on GitHub to trigger Vercel production deployment, then re-verify `https://destiva.vercel.app/` in a live browser.
