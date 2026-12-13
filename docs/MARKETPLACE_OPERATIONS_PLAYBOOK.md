# DESTIVA — Vijayawada Marketplace Operations Playbook

**Owner:** DESTIVA Pilot Ops / Platform Admin  
**Primary Consoles:** `/admin` (Moderation, Verification, Refunds, Growth Analytics), `/organiser` (Host Management), `/venue` (Facility Slots)  
**Guiding Principle:** Trust, payment accuracy, and attendee clarity override short-term listing count.

---

## 1. Organiser & Venue Support Workflow

- **Onboarding Assistance:** Walk new Vijayawada hosts through `/organiser/onboarding` and `/venue` on a call or on-site visit using [ORGANISER_ONBOARDING_GUIDE.md](./ORGANISER_ONBOARDING_GUIDE.md) and [VENUE_ONBOARDING_GUIDE.md](./VENUE_ONBOARDING_GUIDE.md).
- **Verification SLA:** Target `< 24 hours` for verification review via `/admin`. Verify real contact phone, public link/social handle, street address, and media permission before approving.
- **Role Assignments:** Only grant `organiser` / `venue_manager` roles after profile creation (`upsertOrganizerProfile`), and keep `admin` restricted strictly to core operators.

---

## 2. Listing Verification & Quality Control

- Run every `"pending_review"` event through [LISTING_VERIFICATION_CHECKLIST.md](./LISTING_VERIFICATION_CHECKLIST.md).
- In `/admin`, inspect `qualityScorePercent` and `potentialDuplicate` flags:
  - Reject or return to `"draft"` any listing missing a clear venue address, cancellation policy, support contact, or genuine poster image.
  - Suspend listings with fake "verified venue" wording or third-party watermarked photos immediately via `/api/admin/moderation`.

---

## 3. Event Cancellations & Schedule Changes

- **Host-Initiated Cancellation:**
  1. Instruct host to open `/organiser`, click **Cancel**, enter a clear reason (e.g., `"Heavy rain forecast at Patamata Court"`), and confirm cancellation.
  2. Platform automatically notifies attendees (`event_cancelled`), voids issued tickets, resets active registrations, and triggers **100% (`organiser_cancelled_full`)** refunds for captured paid bookings.
  3. Ops verifies settlement status inside `/admin` → `AdminFinanceConsole` (or checks failed refund audit entries `event.cancel_refund_failed`) within `2 hours`.
- **Rescheduling / Venue Update:**
  - Host edits listing at `/organiser/events/[id]/edit`. Changing `startAt`, `endAt`, or `venueName`/`address` automatically dispatches `event_updated` notifications to registered attendees.
  - If any attendee cannot attend the rescheduled slot, Ops grants an admin override full refund (`adminOverride: true`).

---

## 4. Booking Disputes & Refund Requests

| Dispute Scenario | Resolution Standard | System Action |
| --- | --- | --- |
| Attendee cancels `>= 24h` before start | 100% full refund (`full_24h`) | Self-serve via `/bookings` → `POST /api/bookings/[id]/cancel` |
| Attendee cancels `< 24h` before start | Up to 50% refund (`partial_pre_start`) unless organiser waives | Self-serve 50% or Admin override in `/admin` (`AdminFinanceConsole`) |
| Payment debited on Razorpay but pass missing | Check `payment_transactions` & `webhook_events` by `gatewayOrderId` | Replay/reconcile webhook or verify payment ID; never issue duplicate passes manually without DB verification |
| Duplicate booking or accidental double payment | Single user cannot hold 2 active bookings on same event (`DUPLICATE_BOOKING`); if duplicate gateway charge confirmed, issue refund for duplicate capture | Admin full refund on confirmed duplicate transaction |
| Organiser no-show / venue locked | Immediate 100% attendee refund + suspend organiser/venue pending inquiry | Admin sets `adminOverride: true` refund + suspends entity in `/admin` |

---

## 5. QR Scanning & Gate Check-In Failures

1. **Camera Permission Blocked on Host Device:** Switch immediately inside `/organiser/events/[id]/checkin` to either **Upload QR Screenshot** (`jsQR` image upload) or **Manual Ticket Lookup** (`TCK-...` / attendee display name search).
2. **`already_checked_in` (`409`) Warning at Gate:**
   - Do **not** wave the person through blindly; inspect `checkedInAt` timestamp and attendee name in the roster table (`getOrganizerEventCheckInDashboard`).
   - Confirm whether someone from the same multi-pass group (`quantity > 1`, `seatIndex: 1..N`) already scanned the wrong seat image. Each seat has its own `TCK-...` reference.
3. **`wrong_event` / `cancelled` Warning:** Verify the pass date/venue on the attendee's `/bookings/[id]` Signature Pass screen.

---

## 6. User Reports & Incident Escalation Matrix

1. **Report Intake:** Attendees submit reports on any listing (`ReportListingButton` → `POST /api/reports` → `moderation_reports`).
2. **Severity Tiers:**
   - **P0 (Physical safety risk, impersonation, venue unauthorized, active payment failure):** Unpublish/suspend listing in `/admin` within `30 minutes`, halt new checkouts, notify affected attendees, initiate full refunds.
   - **P1 (Inaccurate timings/location, missing equipment, unresponsive host):** Pause/unpublish or contact host within `2 hours`; resolve report (`resolved` / `dismissed`) with written audit notes.
   - **P2 (Minor copy typo, poster crop improvement):** Notify host to update before next session; resolve report.
