# DESTIVA — Prioritised Product Improvements (Post-Pilot Audit & Readiness)

Based on the Sprint 5.1 codebase & deployment readiness audit (December 8, 2026), below is the prioritised backlog of product and technical improvements ranked **after** the Sprint 5.1 fixes already implemented (`organiser cancel auto-refunds`, `Supabase Storage poster URL fix`, `media permission attestation`, `2-step cancel confirmation`, and `Phase 7 pilot funnel dashboard`).

---

## P0 — Immediate Before Scaling Beyond Closed Cohort

1. **Live Payment Mode Re-Verification Checklist (When KYC Completes):**
   - Currently Razorpay runs in `razorpay_test` mode (enforced by server guard). Before enabling `rzp_live_*`, verify production webhook delivery (`/api/webhooks/razorpay`) with real Razorpay `refund.processed` / `order.paid` events and automated settlement alerts for `event.cancel_refund_failed`.
2. **Reschedule Opt-Out / Instant Refund Prompt for Attendees:**
   - When an organiser edits `startAt` or `venueName`, attendees receive an in-app/email update notice (`event_updated`), but `< 24h` attendees who can no longer attend the new time would hit the `50%` partial refund cap unless admin overrides. Add a 48-hour post-reschedule grace flag unlocking 100% self-service refund after a confirmed organiser schedule change.
3. **Venue Hourly Slot Paid Checkout Support:**
   - `/api/venue/reservations` currently manages facility availability cleanly for slot booking, while paid event checkouts run through Razorpay via `/checkout/[slug]`. Adding optional Razorpay advance/deposit checkout for venue facility slots will unify turf payments prior to commercial scale.

---

## P1 — High-Value Pilot UX & Operational Efficiency

4. **Organiser Roster Export & Offline Gate Cache:**
   - In `/organiser/events/[id]/checkin`, add CSV/printable offline check-in roster export for low-signal outdoor venues (e.g., riverfront drives / Kanuru outskirts).
5. **Admin Pilot Cohort Export & Support Queue Notifications:**
   - Trigger an automatic admin notification whenever a new `organiser`, `venue`, `pending_review` event, or `moderation_report` enters the `/admin` queue so ops sees submissions immediately without polling `/admin`.
6. **Public Search Query Telemetry Deduplication:**
   - Deduplicate rapid pagination/filter clicks on `/explore` (`discovery.search` audit log) via search query debounce/session key so search-to-detail conversion stays uninflated by rapid filter toggles.

---

## P2 — Post-Validation Polish & Scale Preparation

7. **Organiser Bulk / Recurring Event Series Cloning:**
   - Weekly Vijayawada clubs (Saturday morning cycling, Friday box cricket) currently duplicate details manually per listing; adding `"Clone last event"` on `/organiser` cuts host listing creation time in half.
8. **Automated Event Completion Job (`completed` Status):**
   - Transition ended `"published"`/`"full"` events past `endAt` cleanly to `"completed"` and send gentle post-experience repeat-discovery prompts (opt-in users only).
9. **Multi-Seat Group Pass Sharing Link:**
   - When one attendee buys `quantity > 1`, allow sharing individual `TCK-...` seat QR passes with crew members directly from `/bookings/[id]`.
