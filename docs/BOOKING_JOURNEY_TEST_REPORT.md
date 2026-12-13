# DESTIVA — Booking Journey & Edge-Case Validation Report (Sprint 5.1)

**Date Verified:** December 8, 2026  
**Branch:** `sprint-5-1-vijayawada-pilot`  
**Live Health Verified:** `https://destiva.vercel.app/api/health` → `{"status":"ok","database":"ready","storageMode":"supabase","paymentMode":"razorpay_test"}`  
**Validation Suite:** [sprint51-pilot-validation.test.ts](../src/tests/sprint51-pilot-validation.test.ts) + 14 existing suites (`db-config`, `map-links`, `sprint1-unit`, `supabase-auth`, `sprint1`–`sprint11`)

---

## 1. End-to-End Flow Matrix Verified

| Journey / Edge Case | Tested Path / Code Module | Verified Result | Notes / Fixes Applied |
| --- | --- | --- | --- |
| **User Registration & Login** | `registerUser`, `authenticateUser`, `sprint1.test.ts` | **PASS** | Duplicate email blocked (`409`), role checks server-side, rate limits enforced. |
| **Organiser Onboarding & Verification** | `upsertOrganizerProfile`, `reviewEntityVerification`, `sprint11.test.ts` | **PASS** | New hosts start `"submitted"`, blocked (`403`) from direct publish until admin sets `"verified"`. |
| **Supabase Poster Upload URL Validation** | `uploadPosterToSupabaseStorage` + `createOrganizerEvent` | **FIXED & PASS** | Fixed `eventWriteSchema` in `organiser/service.ts` to allow HTTPS Supabase Storage public object URLs (`https://*.supabase.co/storage/v1/object/public/`). |
| **Venue Slot Booking & Double-Book Guard** | `upsertVenueProfile`, `createVenueReservation`, `createVenueSlotBlock`, `sprint5.test.ts` | **PASS** | Overlap & closure blocks enforced atomically. |
| **Happy Path (Discover → Detail → Booking → Payment → Ticket → QR Check-In)** | `searchPublishedEvents` → `recordEventView` → `initiateCheckout` → `verifyCheckoutPayment` → `getBookingDetailForUser` → `verifyAndCheckInTicket` | **PASS** | Issued unique QR token + `ticketRef`, atomic check-in updates status to `"checked_in"` and increments gate stats. |
| **Free Instant Booking** | `createBooking` | **PASS** | Zero payment gateway records created; confirms immediately with issued passes. |
| **Failed Payment Recovery** | `failOrAbandonCheckout` | **PASS** | Marks booking `"failed"` and transaction `"failed"`, releases held capacity (`registeredCount` restored), increments `paymentsFailedCount`. |
| **Duplicate Payment Callbacks** | `verifyCheckoutPayment` replay + `processRazorpayWebhook` duplicate `gatewayEventId` | **PASS** | `verifyCheckoutPayment` returns `idempotent: true` with existing tickets; Razorpay webhook returns `processingStatus: "ignored_duplicate"`. |
| **Sold-Out Capacity & Reopening** | `events.status = "full"` + `CAPACITY_EXHAUSTED` + `cancelBooking` | **PASS** | Full event rejects subsequent booking attempts (`409`); cancellation decrements `registeredCount` and reopens `"published"`. |
| **Attendee Cancellation & Policy Refunds** | `cancelBooking` → `evaluateRefundPolicy` → `initiateBookingRefund` → `settleSandboxRefundViaGatewayWebhook` | **PASS** | `full_24h` (100% >=24h), `partial_pre_start` (<=50% <24h), checked-in self-refund blocked; webhook settles refund cleanly. |
| **Organiser Cancellation (Paid + Free)** | `transitionOrganizerEventStatus` (`status: "cancelled"`) + `EventStatusActions` | **FIXED & PASS** | Wired `initiateBookingRefund` (`organiser_cancelled_full`) automatically for active paid bookings; added 2-step confirmation + reason field in `EventStatusActions`. |
| **Organiser Rescheduling** | `updateOrganizerEvent` (`scheduleOrLocationChanged`) | **PASS** | Updates schedule/venue and dispatches `event_updated` notifications to confirmed attendees. |
| **Duplicate QR Scan** | `verifyAndCheckInTicket` second scan | **PASS** | Rejects repeat scan (`409`, `outcome: "already_checked_in"`) and records audit row in `ticket_checkins`. |
| **Notifications & Audit Logs** | `notifyBookingConfirmed`, `notifyBookingCancelled`, `notifyEventScheduleOrStatusChanged`, `recordAuditLog` | **PASS** | Attendee and organiser alerts created atomically across bookings, check-in, refunds, reschedules, and cancellations. |

---

## 2. Issues Caught & Remediated During Phase 1 & Phase 4

1. **Supabase Storage Poster Rejection (`organiser/service.ts`):** `STORAGE_DRIVER=supabase` returns `https://<ref>.supabase.co/storage/v1/object/public/posters/...`, which was rejected by `eventWriteSchema`. Updated schema validation to permit validated Supabase Storage public URLs alongside `/api/uploads/posters/` and `/demo-posters/`.
2. **Organiser Event Cancellation Leaving Paid Bookings Unrefunded (`organiser/service.ts`):** Cancelling a published event previously set `bookings.status = "cancelled"` without initiating `payment_refunds`. Updated `transitionOrganizerEventStatus` to automatically trigger full `organiser_cancelled_full` refunds for eligible paid bookings, reset `registeredCount = 0`, and notify attendees.
3. **One-Click Destructive Event Cancel (`event-status-actions.tsx`):** Added an inline confirmation step and optional attendee cancellation reason input before submitting `status: "cancelled"`.
4. **Photo & Content Permission Attestation (`event-form.tsx`):** Added a required confirmation checkbox for non-draft submissions (`pending_review` / `published`).

---

## 3. Automated Verification Summary (December 8, 2026)

- **`npm run typecheck` (`tsc --noEmit`):** Exit code `0` (0 errors).
- **ESLint (`eslint` on modified files + repo):** Exit code `0` (0 errors/warnings).
- **Automated Test Suites (`--test --test-isolation=none` on PGlite):**
  - 14 existing suites (`db-config`, `map-links`, `sprint1-unit`, `supabase-auth`, `sprint1`–`sprint11`): `TOTAL_FAILED_SUITES=0`.
  - New [sprint51-pilot-validation.test.ts](../src/tests/sprint51-pilot-validation.test.ts): `pass 1, fail 0` (`PILOT_TEST_EXIT=0`).
- **Live Customer Payment Note:** All automated payment and refund checks verified against Razorpay test/sandbox cryptography; live production INR settlements remain disabled until KYC activation is explicitly approved.
