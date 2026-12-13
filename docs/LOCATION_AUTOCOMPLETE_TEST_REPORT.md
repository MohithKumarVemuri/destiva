# DESTIVA — Location Autocomplete Test Report (Sprint 5.0.4)

**Component:** [src/components/ui/locality-autocomplete.tsx](../src/components/ui/locality-autocomplete.tsx)  
**Integrated Into:** [src/components/organiser/event-form.tsx](../src/components/organiser/event-form.tsx) (`allowOtherLocation`) & [src/components/events/explore-filters.tsx](../src/components/events/explore-filters.tsx) (`compact`)

---

## 1. Implemented Capabilities

- **Instant Case-Insensitive Partial & Fuzzy Matching (`matchLocalityScore`):**
  - Exact / prefix / word-prefix / substring / subsequence & 3-char prefix tolerance.
  - Verified test cases: `"Pata"` → `Patamata` (`score >= 80`), `"Gunn"` → `Gunadala` (`score > 0`), `"Benz"` → `Benz Circle` (`score >= 80`).
- **Accessible Keyboard & Touch Controls:**
  - ARIA `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `ArrowDown`, `ArrowUp`, `Enter` to select, `Escape` to close, clear button (`X`), touch/click selection, and `"No matching localities found in Vijayawada"` empty state.
- **Canonical Relationship + `"Other location"` Support:**
  - Verified selections store canonical `localitySlug` → `localityId` in Postgres.
  - Changing City resets `localitySlug` and `otherLocality` cleanly.
  - Selecting **"Other location (unlisted area)"** lets hosts enter a custom area label stored inside `address` without polluting verified `localities` taxonomy.
