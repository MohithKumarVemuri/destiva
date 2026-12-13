# DESTIVA — Vijayawada Controlled Pilot Plan (Sprint 5.1)

**Target Launch City:** Vijayawada, Andhra Pradesh (`citySlug: "vijayawada"`)  
**Live Platform:** https://destiva.vercel.app/  
**Database & Storage:** Supabase PostgreSQL (`ap-south-1`, Project ID `ndzsxpmvtmpnzktajkys`) + Supabase Storage (`posters` bucket, 4 MB max, JPEG/PNG/WebP)  
**Payment Gateway Mode:** Razorpay Test Mode (`paymentMode: "razorpay_test"`) until live KYC/gateway activation is explicitly approved.

> **Honest Baseline Notice:** As verified on the live production database on December 8, 2026 (`list_tables` & `getGrowthAnalyticsDashboard`), DESTIVA currently has **0 onboarded organisers**, **0 verified venues**, **0 published experiences**, **0 bookings**, and **2 registered platform accounts**. All volume numbers below are **pilot activation targets**, never claimed existing traction.

---

## 1. Pilot Mission & Scope

Validate DESTIVA end-to-end as a trustworthy local discovery, booking, digital pass, and venue facility-slot marketplace in Vijayawada with a bounded cohort before any public marketing push.

### Strictly In-Scope Supply Categories (Curated Catalogue Target: 10–20 Genuine Hosts/Venues)
1. **Sports Venues & Turfs (Target: 3–5 verified facilities):** Box cricket turfs, badminton courts, pickleball courts, futsal/football turfs across Benz Circle, Patamata, Kanuru, Moghalrajpuram, Gunadala, and Poranki.
2. **Events & Live Sessions (Target: 3–5 hosts):** Acoustic music sets, open mics, karaoke evenings, comedy nights, and creative/culinary workshops.
3. **Community Groups & Meetups (Target: 2–5 collectives):** Board-game & chai clubs, reading circles, photography walks, language/hobby meetups.
4. **Outings & Morning Drives (Target: 2–5 hosts):** Early-morning Krishna riverfront cycling pelotons, heritage walks (Undavalli/Prakasam promenade), weekend road convoys.

### Strictly Out of Scope During Pilot
- Live customer INR charges (keep Razorpay in `razorpay_test` mode / genuinely free experiences until post-pilot sign-off).
- Native mobile applications.
- Unverified self-publishing, fake listings, sample review generation, or mass public advertising.
- Activating expansion cities (`hyderabad`, `visakhapatnam`, `guntur`, `tirupati` remain `"Expansion Ready (Pre-Launch)"`).

---

## 2. Phase Rollout Schedule

### Stage A — Supply Onboarding & Verification (Weeks 1–2)
1. Identify 10–20 real Vijayawada hosts, turf managers, and community coordinators across Benz Circle, MG Road, Labbipet, Patamata, Kanuru, and Moghalrajpuram.
2. Conduct 1-on-1 onboarding walkthroughs via `/organiser/onboarding` and `/venue` (using [ORGANISER_ONBOARDING_GUIDE.md](./ORGANISER_ONBOARDING_GUIDE.md) and [VENUE_ONBOARDING_GUIDE.md](./VENUE_ONBOARDING_GUIDE.md)).
3. Collect written media/photo permissions (`mediaRightsConfirmed` + uploaded genuine venue/event images via `/api/uploads/poster`), street address, GST/cancellation terms, and test-check host/manager access.
4. Platform admin reviews each host/venue and listing in `/admin` (`AdminModerationConsole`) against [LISTING_VERIFICATION_CHECKLIST.md](./LISTING_VERIFICATION_CHECKLIST.md) before flipping `verificationStatus: "verified"` and `status: "published"`.

### Stage B — Closed Verification Run (Mid-Week 2)
1. Walk every newly onboarded organiser through creating a draft, submitting for review, publishing after verification, rescheduling notifications, QR gate scanning (`/organiser/events/[id]/checkin`), and organiser cancellation + full auto-refund testing.
2. Require every paid listing to state clear INR fee notes and cancellation windows (`full_24h` / `partial_pre_start` / `organiser_cancelled_full`).

### Stage C — Invited User Cohort (Weeks 3–4 · Target: 50–100 Invited Attendees)
1. Invite 50–100 local Vijayawada participants (friends-of-hosts, sports turf regulars, cycling/community club members) via direct invite links (`/auth/register` or `/explore`).
2. Observe real behaviour without synthetic seeding:
   - Search & neighbourhood filter patterns across the 23 configured localities (`12`+ active in Vijayawada).
   - Experience detail engagement (`analytics_events` `'event_viewed'` + `fromSearch` referral tag).
   - Free instant confirmations and Razorpay test checkouts.
   - QR ticket scanning at real check-in desks using `/organiser/events/[id]/checkin`.
   - Group plan coordination (`/api/growth/plans`) and post-event repeat bookings.

### Stage D — Review & Scale Gate (End of Week 4)
Review real database metrics in `/admin` (`AdminGrowthAnalytics` + [PILOT_ANALYTICS_REPORT.md](./PILOT_ANALYTICS_REPORT.md)) and prioritise fixes from [PRIORITISED_PRODUCT_IMPROVEMENTS.md](./PRIORITISED_PRODUCT_IMPROVEMENTS.md) before considering live payment activation (`rzp_live_*`) or broader city marketing.

---

## 3. Supply-to-Demand Neighbourhood Targets (Vijayawada)

| Hub / Locality | Priority Verticals | Target Pilot Listings |
| --- | --- | --- |
| Benz Circle & MG Road | Acoustic music, workshops, box cricket | 3–4 |
| Labbipet & Patamata | Pickleball, badminton, tabletop meetups | 3–4 |
| Moghalrajpuram & Siddhartha | Chai clubs, spoken word, karaoke/open mic | 2–3 |
| Kanuru & Poranki | Floodlit cricket turfs, weekend futsal | 2–3 |
| Prakasam Barrage / Bhavanipuram | Dawn cycling, coffee walks, riverfront drives | 2–3 |
