# DESTIVA — Role & Permission Matrix (Sprint 5.0.3)

All permissions are enforced **server-side** via `requirePageRole` (SSR pages), `assertAuthenticated` / `assertHasRole` (Route Handlers), entity ownership checks (`organizerId` / `userId`), and Supabase PostgreSQL RLS policies. Frontend visibility is convenience only.

| Capability / Resource | Unauthenticated Visitor | User / Attendee (`attendee`) | Host / Organiser (`organiser`) | Venue Manager (`venue_manager`) | Platform Admin (`admin`) |
| --- | --- | --- | --- | --- | --- |
| Browse active cities, categories, verified non-demo listings (`/`, `/explore`, `/events/[slug]`, `/venues`) | Allow | Allow | Allow | Allow | Allow |
| Register / Sign in / Reset session (`/auth/*`, `/api/auth/*`) | Allow | Allow (self) | Allow (self) | Allow (self) | Allow (self) |
| Save experiences, group plans, referrals, profile edit, account deactivation (`/profile`, `/saved`) | Deny (`401`) | Own only | Own only | Own only | Own + Admin view |
| Book free/paid experiences, view own bookings & digital passes (`/bookings`, `/bookings/[id]`, `/api/bookings/*`, `/api/checkout/*`) | Deny (`401`) | Own only (`userId = session.userId`) | Own only | Own only | Own + Admin finance view |
| Download receipt / cancel / request refund (`/api/bookings/[id]/receipt`, `/cancel`, `/api/refunds`) | Deny (`401`) | Own booking only (`404`/`403` otherwise) | Own event bookings (for organiser cancel/refund) | Own venue reservations | Full + Admin override |
| Submit organiser onboarding (`/organiser/onboarding`, `/api/organiser/onboarding`) | Deny (`401`) | Creates `"submitted"` profile | Updates own profile (`verificationStatus` unchanged) | Updates own profile | Reviews & verifies |
| Create / edit / submit listings (`/organiser`, `/api/organiser/events/*`) | Deny (`401`) | Deny (`403`) | **Own listings only** (`403` cross-host); direct publish requires `verified` | Own listings (if also `organiser`) | Full moderation |
| Scan QR passes & view check-in roster (`/organiser/events/[id]/checkin`, `/api/organiser/events/[id]/checkin`) | Deny (`401`) | Deny (`403`) | **Own events only** (`holderName`, `ticketRef`, `seatIndex`, `status`; zero emails) | Deny (`403`) | Allowed |
| Manage venues, courts, slot blocks (`/venue`, `/api/venue/*`) | Deny (`401`) | Deny (`403`) | Own venues (if `venue_manager`) | **Own venues only** | Full |
| User directory, grant/revoke roles, activate/suspend (`/admin`, `/api/admin/users`) | Deny (`401`) | Deny (`403`) | Deny (`403`) | Deny (`403`) | **Allowed** (audit logged; self-lockout blocked) |
| Verify hosts/venues, moderate listings, resolve reports, manage categories/localities (`/api/admin/moderation`) | Deny (`401`) | Deny (`403`) | Deny (`403`) | Deny (`403`) | **Allowed** (audit logged) |
| View security & audit logs, platform analytics (`/admin`) | Deny (`401`) | Deny (`403`) | Deny (`403`) | Deny (`403`) | **Allowed** |
