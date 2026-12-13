# DESTIVA — Pilot Analytics Report & Telemetry Architecture (Sprint 5.1)

**Data Source:** Live Supabase PostgreSQL (`ndzsxpmvtmpnzktajkys`, `ap-south-1`)  
**Internal Dashboard:** `/admin` → `AdminGrowthAnalytics` ([admin-growth-analytics.tsx](../src/components/admin/admin-growth-analytics.tsx))  
**Server Aggregation Module:** [analytics.ts](../src/server/modules/growth/analytics.ts) (`getGrowthAnalyticsDashboard`)

---

## 1. Current Live Production Snapshot (December 8, 2026)

Directly queried from live Supabase PostgreSQL tables (`public.*`) via Supabase MCP — **0 fabricated records**:

| Metric (Real Non-Demo Records) | Live Value | Underlying Table(s) |
| --- | --- | --- |
| Registered Accounts | `2` (`is_demo_account = false`) | `public.users`, `public.profiles` |
| Active Role Assignments | `5` | `public.user_roles` |
| Configured Launch Cities / Localities | `5` cities (`1` active: Vijayawada) / `23` localities | `public.cities`, `public.localities` |
| Active Taxonomy Categories | `19` | `public.categories` |
| Verified Organisers | `0` (`0` total submitted) | `public.organizers` |
| Verified Venues / Facilities | `0` (`0` venues / `0` facilities / `0` reservations) | `public.venues`, `public.venue_facilities`, `public.venue_reservations` |
| Published Experiences | `0` (`0` drafts / `0` pending_review) | `public.events` |
| Listing Views (`event_viewed`) | `0` | `public.analytics_events` |
| Search Impressions (`discovery.search`) | `0` | `public.audit_logs` |
| Bookings / Tickets / Check-ins | `0` bookings / `0` passes / `0` scans | `public.bookings`, `public.tickets`, `public.ticket_checkins` |
| Payments & Refunds | `0` captured / `0` failed / `0` refunds (`₹0`) | `public.payment_transactions`, `public.payment_refunds` |
| Support / Safety Reports | `0` | `public.moderation_reports` |

---

## 2. Internal Pilot Funnel Instrumentation Added in Sprint 5.1

To satisfy Phase 7 pilot observability with **zero destructive schema changes**, Sprint 5.1 instrumented and wired all 12 core marketplace KPIs directly from live database tables (`is_demo_content = false` and `is_demo_account = false` enforced everywhere):

| Phase 7 Required KPI | Calculation in `getGrowthAnalyticsDashboard` (`pilotFunnel`) | Dashboard Card Location |
| --- | --- | --- |
| **Active verified organisers** | `organizers` where `!isDemoContent && verificationStatus = 'verified'` | Organiser Verification |
| **Organiser onboarding completion** | `activeVerifiedOrganisers / nonDemoOrganisers * 100`% | Organiser Verification |
| **Published experiences** | `events` where `!isDemoContent && status IN ('published', 'full')` (+ `pending_review`, `draft` counts) | Listing Supply |
| **Listing views** | `analytics_events` where `eventName = 'event_viewed'` on non-demo events (logged for both signed-in & anonymous visitors) | Views & Search Funnel |
| **Search-to-detail conversion** | `viewsFromSearchCount` (views referred from `/explore`) / `discovery.search` count in `audit_logs` | Views & Search Funnel |
| **Detail-to-booking conversion** | `pilotConfirmedBookingsCount / listingViewsCount * 100`% | Booking Conversion |
| **Booking completion** | `bookingsConfirmedCount / bookingsAttemptedCount * 100`% | Booking Conversion |
| **Payment success & failure** | `payment_transactions`: captured (`captured`, `partially_refunded`, `refunded`) vs `failed` / `expired` | Payments & Refunds |
| **Cancellation & refund rates** | Cancelled non-demo bookings (`bookingsCancelledCount / bookingsAttemptedCount`) and refund count/INR from `payment_refunds` | Payments & Refunds |
| **Attendance** | `ticketsCheckedInCount / ticketsValidOrAttendedCount * 100`% | Attendance & Reports |
| **Repeat bookings** | Users with `>= 2` confirmed bookings (`repeatBookersCount / uniqueBookers * 100`%) | Repeat Booking Rate |
| **User support requests** | Total and open/under-review cases in `moderation_reports` | Attendance & Reports |

---

## 3. Pilot Guardrails for Cohort Reporting

- **Zero Demo Pollution:** Every query explicitly excludes `isDemoContent` events/organisers/venues and `isDemoAccount` users so seeded test runs can never inflate Vijayawada cohort numbers.
- **Honest Denominator Handling:** When denominators (`listingViewsCount`, `searchImpressionsCount`, `bookingsAttemptedCount`) equal `0`, percentages display `0%` cleanly without NaN or synthetic baselines.
- **Privacy Protection:** Aggregated dashboard numbers never expose attendee email addresses, phone numbers, or QR secrets on analytics panels.
