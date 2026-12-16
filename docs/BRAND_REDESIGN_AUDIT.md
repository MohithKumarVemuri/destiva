# DESTIVA — Brand & Website Redesign Audit

**Audited URL:** `https://destiva.vercel.app/`  
**Viewports Checked:** `1440×900` (desktop), `768×1024` (tablet), `390×844` (mobile)  
**Authenticated Routes Checked:** `/admin`, `/organiser/events/new`, `/bookings`, `/profile` (as `mohithkumarvemuri@gmail.com`)

---

## Findings from Live Browser Inspection
1. **Repetitive Onboarding Messaging:** The homepage repeats `"Onboarding hosts"` **8 times** across category/lane cards, creating a repetitive, template-like impression while `0` listings are published.
2. **Technical Map Jargon:** The homepage renders a dark coordinate plane (`Vijayawada Coordinate Matrix` / `2.5D Plane`) instead of a human-readable, searchable Vijayawada locality browser.
3. **Typography System:** Currently loads `Sora`, `Plus Jakarta Sans`, and `Inter` instead of an editorial **Instrument Serif** + **Instrument Sans** system.
4. **Colour System & Neon Accents:** Uses `#C9F36A` neon lime highlights and `#101114`/`#E64A19` dark-first surfaces instead of the restrained **Warm Paper (`#F4F1EA`)**, **Primary Ink (`#171717`)**, **Vermilion (`#C65336`)**, **Muted Stone (`#77736D`)**, and **Border (`#D8D2C8`)** palette.
5. **Navigation & Homepage Sequence:**
   - Primary nav currently shows `Discover / Explore / Saved / Bookings / Profile` rather than `Discover / Explore / Events / Sports / Communities` with Search & Account on the right.
   - Homepage duplicates category/lane presentations (`DiscoveryLanesBrowser` + `Editorial City Lanes` + `Explore by category`), and hero copy/layout need to move to `"Vijayawada, beyond the usual."` with asymmetric editorial framing and video-first hero + optional replayable intro reveal.
6. **Technical Health (Preserved):** `0` console errors, `0` failed network requests (`>= 400`), `0` broken images, `0` horizontal overflow on `/`, `/explore`, `/categories/sports`, `/auth/login`, `/admin`, `/organiser/events/new`, `/bookings`, and `/profile`.
