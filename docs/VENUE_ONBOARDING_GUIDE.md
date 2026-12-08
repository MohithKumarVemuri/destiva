# DESTIVA — Sports Venue & Studio Onboarding Guide

**Applies to:** Cricket turfs, badminton arenas, pickleball courts, futsal pitches, and movement/rehearsal studios in Vijayawada.  
**Management Console:** `/venue` · **Public Directory:** `/venues` & `/venues/[slug]`

---

## 1. When to Use Venue Slot Scheduling vs. Event Listings

- **Use Venue Facility Slots (`/venue`):** When your sports complex or turf rents recurring **hourly / 30-minute court or pitch slots** across fixed daily opening and closing hours (e.g., `06:00` to `23:00` IST).
- **Use Event Listings (`/organiser/events/new`):** When you run an **organised group mixer, weekend tournament, coaching clinic, or community game** with a shared pass price and QR attendance check-in.

Many Vijayawada venues use **both**: hourly court slots under `/venue` plus a weekly Friday/Saturday night community mixer under `/organiser`.

---

## 2. Venue Onboarding Step-by-Step

1. **Create Owner Account & Organiser Profile:** Complete `/organiser/onboarding` first (venues link to your `organizer` record). Admin can grant or activate the `venue_manager` role in `/admin` or onboarding.
2. **Configure Venue Profile (`/venue` → Venue Profile Tab):**
   - **Venue Name & Street Address:** Real physical name and full Vijayawada street address (`>= 12` chars) + Locality (`Benz Circle`, `Kanuru`, `Patamata`, `Poranki`, etc.).
   - **Coordinates / Map Link:** Accurate latitude/longitude or verified Google Maps URL so `/venues/[slug]` generates accurate Google Maps, Apple Maps, and Mappls India directions.
   - **Operating Hours (`Asia/Kolkata`):** Open/close times (`HH:00` or `HH:30` alignment) and active `WEEKDAYS` (`Mon`–`Sun`).
   - **Amenities:** Accurate list only (e.g., `Floodlights`, `Parking`, `Drinking water`, `Washrooms`, `First-aid kit`). Never check unbuilt amenities.
   - **Slot Cancellation Policy:** Explicit hourly slot refund/reschedule window (`min 15` chars description required).
3. **Add Individual Facilities / Courts (`/venue` → Facilities Tab):**
   - Create one facility per bookable unit (`Turf Pitch A`, `Badminton Court 1`, `Pickleball Court 2`) with:
     - **Sport / Activity Type**
     - **Hourly Rate (₹)**
     - **Slot Duration** (`30`, `60`, or `90` minutes)
     - **Active / Inactive toggle**
4. **Block Maintenance or Offline Bookings Immediately (`/venue` → Slot Schedule & Closures Tab):**
   - If you accept walk-in or WhatsApp bookings at the venue counter, create an instant **`createVenueSlotBlock`** closure on `/venue` for that hour so online users never double-book an occupied pitch.
5. **Verification Gate Before Public Visibility:**
   - New venues start as `verificationStatus: "submitted"`. They do **not** appear in `/venues` until DESTIVA Admin verifies venue authority, physical address, and operating schedule in `/admin`.

---

## 3. Venue Quality & Permission Checklist

- Written/recorded authorization from the venue owner or authorised facility manager (`contactPhone` & `contactEmail` verified).
- Original facility photos only (no stock graphics or photos copied from third-party aggregator listings without permission).
- Clear floodlight timing cutoffs (important for outdoor cricket/pickleball in Vijayawada residential zones after 22:30 IST).
- Confirmed backup escalation contact on site for slot disputes or rain interruptions.
