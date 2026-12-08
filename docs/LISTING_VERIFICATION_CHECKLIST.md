# DESTIVA — Listing & Supply Verification Checklist

**Reviewer:** Platform Admin (`/admin`)  
**Applies to:** Submitted Organiser Profiles (`organizers`), Submitted Venues (`venues`), and Submitted/Published Listings (`events`).

> **Core Verification Rule:** Never mark an organiser, venue, or listing as `verified` or `published` without completing all checks below. Do not publish unpermissioned businesses or placeholder schedules.

---

## 1. Organiser Verification Gate (`organizers.verificationStatus = "verified"`)

- [ ] **Real Entity & Contact:** Authentic local name (collective, club, venue, or host) with working email and reachable phone number.
- [ ] **Identity & Local Authority Check:** Verified public social link / Instagram / website (`websiteUrl`) OR direct phone/in-person verification in Vijayawada recorded in moderation note.
- [ ] **Operating Area Accurate:** Matches real Vijayawada neighbourhood (`Benz Circle`, `Patamata`, `Kanuru`, `Labbipet`, `Moghalrajpuram`, `MG Road`, etc.).
- [ ] **Policy Accepted:** `policyAcceptedAt` timestamp present (`acceptPolicy = true`).
- [ ] **Not Demo Content:** `isDemoContent === false`.

---

## 2. Venue Verification Gate (`venues.verificationStatus = "verified"`)

- [ ] **Linked Verified Organiser:** Owning organiser profile is active and verified.
- [ ] **Physical Street Address Verified:** Street address (`>= 12` chars), landmark, and coordinates point to the real facility location.
- [ ] **Manager Authorization Confirmed:** Facility owner or authorised manager approved listing hours and rates on DESTIVA.
- [ ] **Operating Hours & Facilities Match Reality:** `Mon–Sun` schedule, `openTime`/`closeTime`, slot durations, and hourly INR prices match on-site rates.
- [ ] **Cancellation Terms Stated:** Clear hourly cancellation/rain policy present (`>= 15` chars).

---

## 3. Experience Listing Verification Gate (`events.status = "published"`)

Every listing inspected in `/admin` (`AdminModerationConsole` shows automatic `evaluateListingQuality` score and `potentialDuplicate` warning):

- [ ] **Listing Quality Score = 100% (`quality.readyForLaunch === true`):**
  - [ ] Authentic poster image uploaded (`posterUrl` from `/api/uploads/posters/` or Supabase Storage `posters` bucket).
  - [ ] Explicit cancellation & refund policy filled.
  - [ ] Public support contact (email or desk phone) filled.
  - [ ] Specific Vijayawada `localityId` selected.
  - [ ] Full street address (`>= 12` chars) + accurate venue name.
  - [ ] Accurate `capacity` and honest `capacityReliable` setting.
- [ ] **Photo & Content Permission:** Host confirmed rights/permission for every uploaded image; zero stock watermarks or embedded AI text/QR codes.
- [ ] **Category & Terminology Accuracy:** Correct parent/sub-category; sports listings specify turf type (box cricket vs football vs pickleball).
- [ ] **Schedule Validity:** Future `startAt` < `endAt` in `Asia/Kolkata`, reasonable `registrationCloseAt` <= `endAt`.
- [ ] **Pricing Honesty:** `priceMode = "paid"` specifies integer INR `>= 1` with transparent `feeNotes`; `free` is genuinely zero cost.
- [ ] **Zero Duplicate Conflict:** No overlapping active listing (`potentialDuplicate === false`) within ±4h for the same organiser & title.
- [ ] **No Unresolved Safety Reports:** `hasOpenReport === false` in `moderation_reports`.
