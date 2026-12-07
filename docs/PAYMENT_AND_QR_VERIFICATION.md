# DESTIVA — Payment Gateway & Digital QR Verification Report

---

## 1. Razorpay Gateway Integration Verification

### Gateway Mode Controls (`src/config/env.ts` & `src/server/modules/payments/gateway.ts`)
- **Strict Live Block:** Any `RAZORPAY_KEY_ID` starting with `rzp_live_` is rejected at config load and checkout runtime unless `PAYMENT_ALLOW_LIVE_MODE="true"`. Live mode remains **disabled** until explicit owner approval and KYC activation.
- **Zero Production Simulation (`authorizeSandboxPaymentForBooking`):**
  - Hardened in Sprint 5.0.1 to throw `403 SANDBOX_SIMULATOR_DISABLED` whenever `NODE_ENV === "production"` OR `PAYMENT_GATEWAY_MODE !== "sandbox"`.
  - Automated test verified cleanly in `src/tests/sprint10.test.ts`.
- **Real Test Mode Checkout (`PAYMENT_GATEWAY_MODE="razorpay_test"`):**
  - Server creates real Razorpay orders via `POST https://api.razorpay.com/v1/orders` (`currency: "INR"`, `amount: totalAmountInr * 100`).
  - Client (`src/components/checkout/checkout-flow-client.tsx`) dynamically loads `https://checkout.razorpay.com/v1/checkout.js`, opens Razorpay's Test Mode widget, handles `payment.failed` and modal dismissal via `POST /api/checkout/fail` (releasing capacity holds immediately), and forwards `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` to `POST /api/checkout/verify`.
  - Server verifies HMAC-SHA256 (`orderId|paymentId` with `RAZORPAY_KEY_SECRET` via `crypto.timingSafeEqual`) before confirming booking and issuing tickets.
- **Idempotent Webhooks (`src/app/api/webhooks/razorpay/route.ts`):**
  - Verifies raw request text body against `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET`.
  - Deduplicates via `webhook_events.gateway_event_id` unique index and logs structured redacted outcomes (`webhook.razorpay.processed` / `webhook.razorpay.failed`).
- **Refund Lifecycle (`src/server/modules/payments/refunds.ts`):**
  - Server-evaluated cancellation policy windows (`>24h` 100%, `<24h` 50%, post-start/checked-in 0%; 100% on organiser cancellation).
  - Test/Live refunds call `POST https://api.razorpay.com/v1/payments/{id}/refund` with unique `idempotencyKey`.

### Steps Required on Razorpay Dashboard to Activate Live Mode Later
1. Complete Razorpay Merchant KYC, bank settlement verification, and GST/business registration.
2. In Razorpay Dashboard (**Test Mode** first): generate `rzp_test_*` API Key ID + Secret, create a Webhook pointing to `https://<your-domain>/api/webhooks/razorpay` subscribed to `payment.captured`, `payment.failed`, `refund.processed`, and `refund.failed`, and test end-to-end on Vercel Preview.
3. Only after owner approval to accept real customer payments: switch Razorpay Dashboard to **Live Mode**, generate `rzp_live_*` key + secret + live webhook secret, and update Vercel Production env vars (`PAYMENT_GATEWAY_MODE="razorpay_test"`/`rzp_live_*`, `PAYMENT_ALLOW_LIVE_MODE="true"`).

---

## 2. Digital QR Ticketing Security Verification

- **Token Generation (`src/server/modules/ticketing/qr.ts`):**
  - Generates `DSTV1.` + 24 random cryptographically secure bytes (`base64url`).
  - Stores only `sha256` hash (`tickets.qr_token_hash`, unique index) and AES-256-GCM ciphertext (`tickets.qr_token_encrypted`) keyed from `SESSION_SECRET`.
  - Zero attendee email, phone number, payment ID, or PII exists inside the QR string.
- **Issuance Gating:** Free bookings confirm and generate tickets transactionally (`createBooking`); paid bookings hold spots in `awaiting_payment` with **0 tickets** until server-verified payment capture or webhook confirmation.
- **Programmatic Scannable Artwork:** `QRCode.toString(..., { errorCorrectionLevel: "H", margin: 4, color: { dark: "#101317", light: "#FFFFFF" } })` renders clean contrast-preserving vector/PNG QR codes overlaid cleanly in a dedicated quiet-zone container separate from category pass artwork (`src/lib/tickets/artwork.ts`).
- **Atomic Gate Verification (`verifyAndCheckInTicket` in `src/server/modules/bookings/service.ts`):**
  - Requires `organiser` ownership of target event (or `admin`). Cross-organiser scans fail with `403`.
  - Rejects `invalid`, `wrong_event`, `cancelled`, `expired`, and duplicate `already_checked_in` attempts atomically under row-level transactions (`5` concurrent duplicate scans yield strictly `1 checked_in` and `4 already_checked_in` — proven in `sprint10.test.ts`).
  - Logs check-in failure warnings via redacted `logServerEvent("warn", "checkin.verification_rejected", ...)` and persists `ticket_checkins` timestamps & actor audit trails.
