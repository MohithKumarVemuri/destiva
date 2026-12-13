# DESTIVA — Responsive QA Report (Sprint 5.0.4)

**Tested Live Baseline:** `https://destiva.vercel.app/` (`master`) across **55** viewport/route checks (`11` routes × `5` viewports: `1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`).  
**Baseline Screenshots:** `sprint-5-0-4-before/` (`home__desktop-1440.png`, `admin__desktop-1440.png`, `organiser-new__desktop-1440.png`, `home__mobile-390.png`, `repro-poster-upload-error.png`, etc.).

---

## 1. Key Findings Across Viewports

- **Desktop (`1440×900`) & Laptop (`1280×800`) on `master`:**
  - `0` horizontal overflow (`scrollW === vw`), `0` console errors, header height `65px`.
  - **Defect:** Signed-in header (`home__desktop-1440.png`, `admin__desktop-1440.png`) overlapped `Vijayawada ⌄` into `Discover` and truncated `Mohith Kumar V...` due to inline role pills. **Fixed in branch** via Account & Workspaces menu dropdown.
  - **Defect:** Below-fold homepage sections mounted at `opacity: 0` before scroll, leaving blank bands. **Fixed in branch** (`Reveal` mounts at `opacity: 1`).
  - **Defect:** Raw coordinates (`16.5062° N · 80.6480° E`, `16.4998° N, 80.6545° E`) appeared publicly on `11/11` routes (`desktop` & `laptop`). **Fixed in branch**.
- **Tablet (`768×1024`) & Mobile (`390×844`, `360×800`):**
  - `0` horizontal overflow across all tested routes (`360px` to `768px`).
  - Mobile footer hidden on `master` (`hidden lg:block`); **fixed in branch** (`pb-24 lg:pb-12`) so footer remains accessible above the bottom navigation bar.
  - Combobox `LocalityAutocomplete` supports touch selection and `min-h-[44px]`/`min-h-[38px]` controls on mobile.

---

## 2. Live Vercel Preview Re-Test Status

Fixes are committed on branch `sprint-5-0-4-qa-stabilisation` and ready for Vercel Preview browser verification across all 5 viewports once deployed/authenticated in Vercel Preview.
