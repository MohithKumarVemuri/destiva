# DESTIVA — Cinematic Introduction Status & Video Specification (Sprint 5.0.4)

**Status:** **Frontend Component Ready (`CinematicIntro`) · Requires Owner-Supplied Video Asset (`public/videos/destiva-intro.mp4`)**

---

## 1. Audit of Why the Video Intro Was Missing on Production (`https://destiva.vercel.app/`)

- Live production (`master`) had zero `<video>` tag (`hasVideo: false` across all 5 viewports) because Sprint 5.0.3 (`CinematicIntro`) has not yet been merged into `master`, and no `.mp4` / `.webm` video file has been supplied in `public/videos/`.
- Per Sprint 5.0.4 strict rules, we do **not** claim the video intro is complete without an actual approved video file.

---

## 2. Integration & Controls Verified in Branch (`src/components/home/cinematic-intro.tsx`)

- **Mounted Route:** `/` (`src/app/page.tsx`) renders the full SSR homepage immediately underneath (`z-50` non-blocking overlay).
- **Video Sources:** `/videos/destiva-intro.webm` and `/videos/destiva-intro.mp4` (`poster="/images/hero-vijayawada-night.jpg"`), falling back cleanly (`onError`) to curated static/photographic city frames when no video file is present.
- **Required UX Controls:** Visible **Skip intro** (`min-h-[40px]`), **Mute/Unmute** (muted by default; zero unprompted autoplay audio), `prefers-reduced-motion` auto-skip, `localStorage` return-visitor memory (`destiva_intro_seen_v1`), and `"Watch intro"` replay control.

---

## 3. Exact Google Flow / Veo Generation Prompt (For Owner Asset Creation)

- **Target Output:** 5–7 second 16:9 master (`1920×1080` / `1280×720`, H.264 MP4 `<= 4 MB` + WebM optional, zero generated text or logos; center-safe framing for mobile crop).
- **Prompt:**  
  *Cinematic 16:9 aerial-to-street montage of Vijayawada at blue-hour dusk, starting with a smooth sweeping drone glide over the illuminated Prakasam Barrage spanning the calm Krishna River reflecting warm amber city lights (0–2s), seamlessly transitioning into warm-lit lifestyle glimpses of friends playing on a floodlit box-cricket turf, an intimate acoustic guitarist under courtyard string lights, and an evening coffee & board-game gathering (2–5s), ending on a dark moody emerald-and-obsidian twilight skyline fade suitable for clean typography overlay. Shot on 35mm anamorphic lens, natural skin tones, zero text, zero logos, zero watermarks, 24fps.*
