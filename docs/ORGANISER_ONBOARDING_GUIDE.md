# DESTIVA — Organiser Onboarding Guide

**Applies to:** Sports clubs, live music/comedy/open-mic hosts, workshop instructors, community/hobby collectives, and driving/cycling leads in Vijayawada.  
**Onboarding Portal:** `/organiser/onboarding` · **Workspace:** `/organiser` · **Listing Builder:** `/organiser/events/new`

---

## 1. Account Setup & Organiser Profile Submission

1. Create an account at `/auth/register` (or sign in at `/auth/login`) using a monitored host email address.
2. Open `/organiser/onboarding` ("Host an experience" in the account menu).
3. Complete **every required profile field**:
   - **Organiser / Collective Name:** Real public group, club, or studio name (`3–100` chars).
   - **Primary Contact Name, Email & Mobile Number:** Direct escalation details for attendees & DESTIVA ops (attendee disputes must reach a real person).
   - **Organiser Type:** Select the closest fit (`community`, `venue`, `sports_club`, `cultural`, `cafe_hospitality`, `workshop_host`, `other`).
   - **Operating City & Area:** Vijayawada + specific neighbourhood(s) (e.g., `Patamata & Benz Circle`).
   - **Website / Instagram / Social Link:** Valid `https://` public link used during admin verification.
   - **Bio / Description:** Concise summary (`20–1000` chars) of who runs your sessions and what attendees can expect.
   - **Safety & Listing Policy Checkbox (`acceptPolicy`):** Required acceptance before submission.
4. Submitting assigns the `organiser` role and sets initial status to **`submitted`** (never auto-verified).

---

## 2. Verification Workflow & Status Lifecycle

Every organiser and event follows strict server-side status separation:

1. **Organiser Verification (`verificationStatus`):**
   - `submitted` → Profile awaiting ops review. Host can create **`draft`** and **`pending_review`** listings, but **cannot** publish directly (`403` enforced server-side).
   - `under_review` → Ops verifying identity, phone reachability, and venue authority.
   - `verified` → Approved by DESTIVA Admin (`/admin`). Host can publish listings directly and manage live attendees.
   - `rejected` / `suspended` → Publishing disabled; active public listings hidden.
2. **Listing Status (`status`):**
   - `draft` → Private working copy visible only to the host.
   - `pending_review` → Submitted into the `/admin` moderation queue for checklist approval.
   - `published` → Live on `/` discovery, `/explore`, `/categories/[slug]`, and `/cities/vijayawada`.
   - `full` → Automatically triggered when `capacityReliable = true` and confirmed + held spots reach `capacity`. Reopens automatically on cancellations.
   - `cancelled` → Immediately notifies confirmed attendees, voids `"issued"` passes, resets active holds, and **automatically initiates full (`organiser_cancelled_full`) refunds** for all paid bookings.

---

## 3. Required Listing Standards Before Submission

1. **Title & Summary (`min 4` / `min 12` chars):** Clear activity, neighbourhood, and session format. Avoid ALL-CAPS clickbait or fake scarcity claims.
2. **Pricing & Fee Transparency:**
   - Choose `free`, `paid` (INR integer `>= ₹1`), or `enquiry`.
   - State what the ticket covers in **Fee notes** & **What is included** (equipment, water, court fees, GST if applicable).
   - Paid pilot sessions currently run in **Razorpay Test Mode** — inform attendees clearly that pilot payments use test mode until live merchant KYC settles.
3. **Cancellation & Refund Policy (Mandatory on Paid Listings):**
   - DESTIVA enforces transparent platform guardrails:
     - **Attendee cancels >= 24h before `startAt`:** Eligible for **100% (`full_24h`) refund**.
     - **Attendee cancels < 24h and before `startAt`:** Eligible for **up to 50% (`partial_pre_start`) refund**.
     - **After `startAt` or after QR check-in:** Non-refundable unless admin overrides for an emergency.
     - **Organiser cancels:** **100% (`organiser_cancelled_full`) automatic refund** initiated for all eligible paid bookings.
   - Do not write policy copy contradicting this minimum attendee guarantee.
4. **Photo & Content Permission Requirements:**
   - Upload genuine JPG, PNG, or WebP posters/photos (`<= 4 MB`) via `/api/uploads/poster` (stored on Supabase Storage).
   - Never upload watermarked stock photos, competitor screenshots, AI-generated logos/QR codes, or photos of a venue you do not have permission to feature.
   - You must check the **Content & media permission** attestation checkbox before submitting for review or publishing.
5. **Capacity & Walkthrough Check-In:**
   - Only check `capacityReliable = true` if DESTIVA tracks all available spots (uncheck if also taking walk-ins/WhatsApp bookings so attendees are never overpromised).
   - Test `/organiser/events/[id]/checkin` before doors open; it supports live camera QR scanning (`jsQR`), uploaded QR image decoding, and manual ticket reference lookup (`TCK-...`).

---

## 4. Category-Specific Expectations

- **Sports & Turfs:** Specify surface type (box cricket turf, wooden badminton, cushioned pickleball), lighting, shoe rules (e.g., non-marking soles), and whether gear/balls are provided.
- **Music / Karaoke / Open Mic:** Mention sound/mic setup, performer slot rules, seating vs standing, and age limits.
- **Communities & Meetups:** State beginner-friendliness, host icebreaker plan, and exact table/cafe check-in landmark.
- **Drives & Cycling Outings:** State exact assembly pin, briefing time, minimum gear (helmet/lights/spare tube), route difficulty, and sweep/emergency contact.
