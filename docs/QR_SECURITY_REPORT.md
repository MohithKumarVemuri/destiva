# DESTIVA — QR Ticket Privacy & Security Report (Sprint 5.0.3)

**Modules Audited:** `src/server/modules/ticketing/qr.ts`, `src/server/modules/bookings/service.ts` (`verifyAndCheckInTicket`, `getOrganizerEventCheckInDashboard`), `src/components/tickets/signature-ticket-card.tsx`, `src/app/api/organiser/events/[id]/checkin/route.ts`

---

## 1. Cryptographic & Privacy Architecture

1. **Opaque Token Payload (Zero PII):**
   - Each generated ticket issues an opaque random/HMAC-backed token (`qrToken`).
   - Database stores `qrTokenHash` (unique index `tickets_qr_hash_uidx`) and `qrTokenEncrypted`.
   - Verified in `sprint503-security-rbac-qr.test.ts`: `qrToken` contains **no email, no phone number, and no `userId`**.
2. **Genuine QR vs. Decorative Artwork Separation:**
   - `SignatureTicketCard` renders a clean high-contrast vector QR matrix (`resolveTicketArtwork` motif overlays sit strictly inside the card header backdrop, never overlapping or distorting the scannable QR quiet zone).
3. **Server-Side Gate Validation & Atomic Check-In:**
   - `verifyAndCheckInTicket` validates `assertHasRole(["organiser", "admin"])` and enforces `existing.organizerId === organizerId` (`403 UNAUTHORISED_ORGANISER` otherwise).
   - Uses an atomic transactional `UPDATE ... WHERE status = 'issued' AND checked_in_at IS NULL` so concurrent gate scanners cannot double-check-in a single pass.
   - Every scan attempt (valid, invalid, wrong event, duplicate, cancelled, expired) writes an immutable audit row into `public.ticket_checkins`.

---

## 2. QR Security Test Results

Verified in `sprint4.test.ts`, `sprint10.test.ts`, and `sprint503-security-rbac-qr.test.ts`:
- **Invalid/forged token:** Rejected with `404` (`outcome: "invalid"`).
- **Duplicate/replay scan:** Rejected with `409` (`outcome: "already_checked_in"`).
- **Cancelled/refunded pass:** Rejected with `409` (`outcome: "cancelled"`).
- **Expired pass (`endAt < now`):** Rejected with `409` (`outcome: "expired"`).
- **Cross-host scan on another host's event:** Blocked with `403` (`UNAUTHORISED_ORGANISER`).
- **Valid ticket scanned at wrong event owned by Host B:** Rejected with `400` (`outcome: "wrong_event"`).
