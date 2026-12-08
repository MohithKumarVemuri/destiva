# DESTIVA — Cinematic Intro Video Asset & Google Flow / Veo Prompt Guide

**Component:** [src/components/home/cinematic-intro.tsx](../src/components/home/cinematic-intro.tsx)  
**Target Asset Paths:**
- `public/videos/destiva-intro.mp4` (H.264, `1920x1080` or `1280x720`, `24fps`, target `<= 4 MB`, `faststart` enabled)
- `public/videos/destiva-intro.webm` (VP9 optional secondary source)
- **Fallback Poster (Already Live):** `public/images/hero-vijayawada-night.jpg`

> Note: Until a generated MP4/WebM clip is placed at `public/videos/destiva-intro.mp4`, `CinematicIntro` automatically falls back (`onError`) to a 4-scene animated editorial photography sequence using DESTIVA's verified `public/images/*.jpg` assets—zero broken video frames and zero blocking load delay.

---

## 1. Exact Google Flow / Veo Generation Prompt

Use the prompt below in Google Flow / Veo (single 6–7 second 16:9 clip, **zero embedded text, logos, or QR codes** — the `DESTIVA` wordmark, tagline `"Your City. Your Next Experience."`, and CTA `"Explore Vijayawada"` are rendered crisply in React typography on top):

> **Prompt:**  
> *Cinematic 16:9 aerial-to-street montage of Vijayawada at blue-hour dusk, starting with a smooth sweeping drone glide over the illuminated Prakasam Barrage spanning the calm Krishna River reflecting warm amber city lights (0–2s), seamlessly transitioning into quick warm-lit human lifestyle glimpses of friends playing on a floodlit box-cricket turf, an intimate acoustic guitarist under courtyard string lights, and a lively evening coffee & board-game gathering (2–5s), ending on a dark moody emerald-and-obsidian twilight skyline fade suitable for clean white typography overlay. Shot on 35mm anamorphic lens, natural skin tones, warm amber & midnight slate color grading, zero text, zero logos, zero watermarks, 24fps.*

---

## 2. Scene Timing & Behavior Contract

- **Scene 1 (`0.0s–1.65s`):** Aerial Vijayawada & Krishna River (`hero-vijayawada-night.jpg` / video start).
- **Scene 2 (`1.65s–3.4s`):** Floodlit sports turfs, acoustic music, and neighbourhood circles (`section-night-sports.jpg`).
- **Scene 3 (`3.4s–4.7s`):** Crisp `DESTIVA` wordmark reveal (`section-night-music.jpg`).
- **Scene 4 (`4.7s–6.9s`):** Tagline `"Your City. Your Next Experience."`, `"Discover. Connect. Experience."`, CTA `"Explore Vijayawada"`.
- **Accessibility & UX Guarantees:**
  - Visible **Skip intro** (`min-h-[40px]`) and **Mute/Unmute** (muted by default) controls at top right.
  - Skipped automatically when `prefers-reduced-motion: reduce` is enabled.
  - Stored in `localStorage` (`destiva_intro_seen_v1`) after dismissal or completion so returning visitors are not interrupted on navigation; replayable anytime via **"Watch intro"**.
