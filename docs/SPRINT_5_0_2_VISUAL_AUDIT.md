# DESTIVA — SPRINT 5.0.2 VISUAL & UX AUDIT (`SPRINT_5_0_2_VISUAL_AUDIT.md`)

**Audited Live URL:** `https://destiva.vercel.app/`  
**Repository / Baseline Commit:** `MohithKumarVemuri/destiva` (`master` @ `305d9b3`)  
**Audit Method:** Automated Playwright (Headless Google Chrome) across 5 viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`) covering 16 public and authenticated routes (80 route-viewport checks total) plus visual screenshot inspection (initial load and scrolled full-page).

---

## 1. Viewport Coverage & Screenshot Inventory

All baseline screenshots were captured into the conversation artifacts directory under `sprint-5-0-2-before/`:

| Route | Desktop (`1440×900`) | Laptop (`1280×800`) | Tablet (`768×1024`) | Mobile (`390×844`) | Small Mobile (`360×800`) |
| --- | --- | --- | --- | --- | --- |
| `/` (initial) | `home__desktop-1440.png` | `home__laptop-1280.png` | `home__tablet-768.png` | `home__mobile-390.png` | `home__mobile-360.png` |
| `/` (scrolled) | `home-scrolled__desktop-1440.png` | — | — | `home-scrolled__mobile-390.png` | — |
| `/explore` | `explore__desktop-1440.png` | `explore__laptop-1280.png` | `explore__tablet-768.png` | `explore__mobile-390.png` | `explore__mobile-360.png` |
| `/categories/sports` | `category-sports__desktop-1440.png` | — | — | `category-sports__mobile-390.png` | — |
| `/cities/vijayawada` | `city-vijayawada__desktop-1440.png` | — | — | `city-vijayawada__mobile-390.png` | — |
| `/venues` | `venues__desktop-1440.png` | — | — | `venues__mobile-390.png` | — |
| `/auth/login` | `login__desktop-1440.png` | — | — | `login__mobile-390.png` | — |
| `/auth/register` | `register__desktop-1440.png` | — | — | `register__mobile-390.png` | — |
| `/legal/terms` | `legal-terms__desktop-1440.png` | — | — | `legal-terms__mobile-390.png` | — |
| `/profile` (auth) | `profile__desktop-1440.png` | — | — | `profile__mobile-390.png` | — |
| `/bookings` (auth) | `bookings__desktop-1440.png` | — | — | `bookings__mobile-390.png` | — |
| `/saved` (auth) | `saved__desktop-1440.png` | — | — | `saved__mobile-390.png` | — |
| `/organiser` (auth) | `organiser__desktop-1440.png` | `organiser__laptop-1280.png` | `organiser__tablet-768.png` | `organiser__mobile-390.png` | `organiser__mobile-360.png` |
| `/organiser/onboarding` | `organiser-onboarding__desktop-1440.png` | — | — | `organiser-onboarding__mobile-390.png` | — |
| `/organiser/events/new` | `organiser-new__desktop-1440.png` | — | — | `organiser-new__mobile-390.png` | — |
| `/venue` (auth) | `venue__desktop-1440.png` | — | — | `venue__mobile-390.png` | — |
| `/admin` (auth) | `admin__desktop-1440.png` | `admin__laptop-1280.png` | `admin__tablet-768.png` | `admin__mobile-390.png` | `admin__mobile-360.png` |

> **Inventory note:** There are currently `0` published events and `0` bookings in production Supabase (`ENABLE_DEMO_SEED=false`), so `/events/[slug]`, `/bookings/[id]`, and `/checkout/[slug]` do not yet have public instances to screenshot live; those templates (`event-gallery.tsx`, `book-experience-card.tsx`, `signature-ticket-card.tsx`, `checkout-flow-client.tsx`) were inspected directly in source and will receive matching shared primitives and visual polish without inventing fake database listings.

---

## 2. Prioritised Defect Log (Measured + Visual)

### P0 — Critical Functional, Visibility & Header Collisions

1. **Below-the-fold homepage sections render as ~1,100px blank voids before scroll (`Reveal` / `StaggerGrid` trap)**
   - **Evidence:** `home__desktop-1440.png`, `home__tablet-768.png`, `home__mobile-390.png` show a solid dark `#202A32` rectangle and solid cream `#FFFFFF` rectangle below the empty state because `Reveal` and `StaggerGrid` (`src/components/motion/primitives.tsx`) mount with `initial={{ opacity: 0 }}` and only animate on IntersectionObserver triggers.
   - **Impact:** Users jumping via anchor links, fast scrollers, or reduced-viewport rendering see giant blank blocks instead of the Vijayawada Atlas and Category Directory.

2. **Signed-in elevated-role header collides and wraps `Sign out` (`1280×800` and `1440×900`)**
   - **Evidence:** `admin__desktop-1440.png`, `admin__laptop-1280.png`, `profile__desktop-1440.png`, `venue__desktop-1440.png`, `saved__desktop-1440.png`, `bookings__desktop-1440.png`.
   - **Visual defect:** When signed in with `Organiser`, `Venue`, and `Admin` role badges, the right utility cluster squeezes the center `<nav>` so `Vijayawada ⌄` directly touches/overlaps `Discover` with `0px` gap, and `Sign out` wraps awkwardly onto two lines (`Sign\nout`). Meanwhile on `<1024px` (`admin__tablet-768.png`, `admin__mobile-390.png`), those elevated role workspace links (`Organiser`, `Venue`, `Admin`) disappear completely from the header.

3. **Footer completely hidden below `1024px` (`hidden lg:block`)**
   - **Evidence:** `src/components/shell/app-shell-client.tsx` line 222 hides the entire footer on tablet (`768×1024`) and mobile (`390×844`, `360×800`). Legal links (`Terms`, `Privacy`, `Refund Policy`), `Host on DESTIVA`, and Vijayawada hubs are unreachable from the bottom of mobile/tablet pages.

4. **Missing semantic `<h1>` on `/venues`, `/bookings`, and `/saved` across all 5 viewports**
   - **Evidence:** Playwright DOM audit reported `h1Count = 0` on `/venues`, `/bookings`, and `/saved` at `1440×900`, `1280×800`, `768×1024`, `390×844`, and `360×800` because `SectionHeader` (`src/components/ui/section-header.tsx`) always renders `<h2>`.

---

### P1 — Empty States, Product Honesty, Atlas Usability & Mobile Touch Targets

5. **Homepage lacks editorial discipline bands & polished onboarding empty state**
   - **Evidence:** `home-scrolled__desktop-1440.png` shows a generic centered dashed-border box (`No published experiences in Vijayawada yet`) with only `"Browse all categories"` and zero organiser CTA (`/organiser/onboarding`). Because `hasAnyListings` is `false`, none of the 7 editorial lifestyle disciplines (Sports & Turfs, Music & Live, Karaoke & Open Mic, Meetups & Community, Drives & Outdoor, Food & Pop-ups, Culture & Festivals) have editorial visual presence yet, while section index labels jump awkwardly from hero directly to `05 HYPERLOCAL ATLAS` and `08 BROWSE BY INTEREST`.
   - **Misleading hero copy:** Hero right-hand card says *"Discover verified evening turfs, riverside cycling groups, and acoustic spaces across the city"* even though `0` verified venues/experiences are published yet.

6. **Explore empty state assumes active filters when none are applied**
   - **Evidence:** `explore__desktop-1440.png` & `explore__mobile-390.png`. With zero query/date/locality filters active, Explore still displays `"No matching experiences found — Try widening your date window, clearing the neighbourhood filter..."` and a `"Reset all filters"` button, instead of explaining cleanly that Vijayawada hosts are currently onboarding and linking to `/organiser/onboarding` and `/cities/vijayawada`.

7. **Vijayawada Atlas pin labels collide and fail 44px mobile touch targets**
   - **Evidence:** `home-scrolled__mobile-390.png` & Playwright metrics (`SMALL_TOUCH mobile-390 /: Benz Circle 14×14, MG Road 14×14, ...`). In the center cluster on 390px and 360px screens, `Moghalrajpuram`, `MG Road`, `Labbipet`, `Benz Circle`, `Patamata`, and `Auto Nagar` labels overlap tightly, and each pin button measures only `14×14px`. In addition, the atlas header should clearly distinguish **Configured Locality** vs **Verified Venue** vs **Published Experiences**.

8. **Sub-minimum mobile touch targets across interactive controls (`390×844` & `360×800`)**
   - **Measured defects:**
     - `/explore`: `Grid view` / `List view` (`32×32px`), category tabs (`24px` height).
     - `/auth/login`: `Password` / `Email link` segmented toggle (`28px` height), `Show password` eye toggle (`28×28px`).
     - `/bookings` & `/organiser` / `/venue`: `Unread only` filter pill (`26px` height), `Refresh notifications` (`28×28px`).
     - `/venue`: Day selector buttons (`Mon`..`Sun`, `24px` height) and `Save venue profile` (`32px` height).

---

### P2 — Design System Over-Pillification, Card Repetition & Alignment Polish

9. **Overuse of `rounded-full` ("pill inflation") & pill-shaped form inputs**
   - **Evidence:** Homepage desktop renders `38` `rounded-full` elements; `/explore` renders `22`. Even multi-line forms on `/auth/login` (`login__mobile-390.png`), `/venue` (`venue__desktop-1440.png`), and `/organiser/onboarding` (`organiser-onboarding__desktop-1440.png`) render **pill-shaped text inputs and `<select>` fields (`rounded-full`)** instead of crisp architectural rectangular/soft-radius (`rounded-lg`) inputs, making forms look generic and cramped alongside `<textarea>` elements (`rounded-2xl`).

10. **Generic repetitive grids on `/cities/vijayawada` and homepage categories**
    - **Evidence:** `city-vijayawada__desktop-1440.png` renders 11 identical white `rounded-2xl` locality cards all repeating `"Active · Filter experiences →"`. Homepage `"Every lane of the city"` renders 8 identical uniform cream rectangles (`home-scrolled__desktop-1440.png`) instead of editorial variety.

11. **Header primary `<nav>` items inherit `h-full` (`64px`) instead of crisp hit states, and non-fullbleed pages vary container visual rhythm**
    - **Evidence:** `/admin`, `/profile`, `/venue`, `/organiser` all render `max-w-7xl` (`mainWidth=1280` at `1440px`), while `/venues`, `/saved`, `/bookings` lack unified page header banners matching the dark editorial header cadence.

---

## 3. Baseline Performance & Accessibility Snapshot

- **HTTP / Runtime Errors:** `0` across all 80 route × viewport checks (`200 OK` on every route; average page load `~1.1s–2.3s`).
- **Console / Network Failures:** `0` console errors, `0` failed requests, `0` broken `<img>` elements.
- **Horizontal Overflow:** `0` routes overflowed horizontally (`scrollWidth === innerWidth`).
- **Accessibility Gaps Found:**
  - `h1Count === 0` on `/venues`, `/bookings`, `/saved`.
  - Mobile touch targets `< 36px` on Atlas pins (`14×14`), view mode buttons (`32×32`), auth mode tabs (`28px`), notification controls (`26–28px`), and venue weekday toggles (`24px`).
  - Scroll-revealed sections temporarily trapped at `opacity: 0` before IntersectionObserver triggers.
