# DESTIVA — Privacy & Security Test Report (Sprint 5.0.3)

**Test Suite:** [sprint503-security-rbac-qr.test.ts](../src/tests/sprint503-security-rbac-qr.test.ts) + Live Supabase Postgres RLS Verification  
**Roles Tested:** Admin, Host A, Host B, User A, User B, Unauthenticated (`anon`)

---

## 1. Negative Security Test Matrix

| # | Negative Test Case | Verified Result | Layer Enforced |
| --- | --- | --- | --- |
| 1 | Unauthenticated visitor requests protected resource (`assertAuthenticated(null)` / `assertHasRole(null, ["admin"])`) | **PASS (`401`)** | API RBAC + Page Guard + RLS |
| 2 | User A attempts Host dashboard/action (`assertHasRole(..., ["organiser", "admin"])`) | **PASS (`403`)** | API RBAC + Page Guard |
| 3 | User A attempts Admin endpoint (`assertHasRole(..., ["admin"])`) | **PASS (`403`)** | API RBAC + Page Guard |
| 4 | User B attempts to view User A's booking detail or receipt (`getBookingDetailForUser` / `getBookingReceiptDto`) | **PASS (`null` / `404`)** | Server Service + RLS `user_id = auth.uid()` |
| 5 | Host A attempts to edit Host B's event (`updateOrganizerEvent`) | **PASS (`403` `OrganiserError`)** | Ownership Check (`existing.organizerId !== organizerId`) |
| 6 | Host A attempts to open Host B's check-in roster (`getOrganizerEventCheckInDashboard`) | **PASS (`403` `BookingError`)** | Ownership Check + RLS `destiva_is_event_owner` |
| 7 | Host A attempts to scan ticket at Host B's event (`verifyAndCheckInTicket`) | **PASS (`403` `UNAUTHORISED_ORGANISER`)** | Server Check-In Service |
| 8 | Host A attempts Admin user-role mutation or self-escalation | **PASS (`403`)** | `assertHasRole(["admin"])` |
| 9 | Admin `listAdminUsers` response inspection | **PASS** | `passwordHash`, sessions, payment tokens omitted |
| 10 | Admin attempts to deactivate own account (`set_active: false`) | **PASS (`400`)** | `updateAdminUserRoleOrStatus` self-lockout guard |
| 11 | Host check-in dashboard DTO attendee inspection | **PASS** | Returns `holderName`, `ticketRef`, `seatIndex` only — zero `email` or phone |

---

## 2. Unresolved Privacy & Operational Risks (Honest Disclosure)

No production system should claim zero privacy risk. Remaining operational risks tracked for pre-commercial hardening:
1. **Leaked Password Protection (`auth_leaked_password_protection`):** Supabase Advisor flagged that HaveIBeenPwned password breach checking is currently disabled in Supabase Dashboard Auth settings and should be enabled prior to public rollout.
2. **Official Grievance Officer Details:** `/legal/privacy` currently lists the pre-launch support placeholder (`support@destiva.in`) and an operational draft banner; registered office address and appointed Grievance Officer details must be published before live commercial payments.
3. **Server-Side Drizzle Connections:** Drizzle ORM uses the PostgreSQL connection string (`postgres` role) which bypasses RLS by design; therefore server-side Route Handler authorization (`assertHasRole` + ownership checks) remains critical and is regression-tested in CI.
