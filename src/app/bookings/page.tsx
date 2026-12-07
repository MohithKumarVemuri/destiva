import {
  ArrowUpRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  Compass,
  CreditCard,
  MapPin,
  Receipt,
  Ticket,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CancelBookingButton } from "@/components/bookings/cancel-booking-button";
import { CancelVenueReservationButton } from "@/components/bookings/cancel-venue-reservation-button";
import { Reveal } from "@/components/motion/primitives";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { SectionHeader } from "@/components/ui/section-header";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { listBookingsForUser } from "@/server/modules/bookings/service";
import {
  formatEventSchedule,
  formatInrPrice,
} from "@/server/modules/discovery/availability";
import { syncUpcomingEventRemindersForUser } from "@/server/modules/notifications/service";
import { listVenueReservationsForUser } from "@/server/modules/venues/service";

async function BookingsContent() {
  await connection();
  const { user } = await requirePageRole(undefined, "/bookings");
  const db = await getDb();
  await ensureSeeded(db);
  await syncUpcomingEventRemindersForUser(db, user.userId);

  const [userBookings, venueReservations] = await Promise.all([
    listBookingsForUser(db, user.userId),
    listVenueReservationsForUser(db, user.userId),
  ]);

  return (
    <div className="space-y-8">
      <Reveal>
        <SectionHeader
          as="h1"
          eyebrow="Digital Wallet & Activity Ledger"
          title="My bookings & passes"
          subtitle="Access your DESTIVA Signature digital passes, live check-in status, and booking notifications."
          actionHref="/explore"
          actionLabel="Explore more"
        />
      </Reveal>

      {userBookings.length > 0 ? (
        <div className="space-y-4">
          {userBookings.map((booking) => {
            const { dateLabel, timeRangeLabel } = formatEventSchedule(
              booking.event.startAt.toISOString(),
              booking.event.endAt.toISOString(),
              booking.event.timezone,
            );
            const checkedInCount = booking.tickets.filter(
              (t) => t.status === "checked_in",
            ).length;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-4">
                  <div className="hidden h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#101317] sm:block">
                    {booking.event.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={booking.event.posterUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono-tech rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
                          booking.status === "confirmed"
                            ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            : booking.status === "cancelled"
                              ? "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                              : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span className="font-mono-tech text-xs font-semibold text-[var(--text-primary)]">
                        {booking.bookingRef}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {booking.quantity}{" "}
                        {booking.quantity === 1 ? "pass" : "passes"} ·{" "}
                        {booking.totalAmountInr === 0
                          ? formatInrPrice("free", 0)
                          : `${formatInrPrice("paid", booking.totalAmountInr)} (${booking.paymentStatus.replace(/_/g, " ")})`}
                      </span>
                      {checkedInCount > 0 ? (
                        <span className="font-mono-tech rounded-full bg-[#101317] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-lime)]">
                          {checkedInCount}/{booking.quantity} checked in
                        </span>
                      ) : null}
                    </div>

                    <h2 className="truncate font-heading text-lg font-bold text-[var(--text-primary)]">
                      <Link
                        href={`/events/${booking.event.slug}`}
                        className="hover:underline"
                      >
                        {booking.event.title}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                        {dateLabel} · {timeRangeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        {booking.event.venueName}
                        {booking.event.localityName
                          ? `, ${booking.event.localityName}`
                          : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                  {booking.status === "awaiting_payment" ||
                  booking.status === "failed" ? (
                    <Link
                      href={`/checkout/${booking.event.slug}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent-coral)] px-4 py-2 text-xs font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)]"
                    >
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      {booking.status === "awaiting_payment"
                        ? "Complete Payment"
                        : "Retry Payment"}
                    </Link>
                  ) : (
                    <Link
                      href={`/bookings/${booking.id}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#101317] px-4 py-2 text-xs font-bold text-[var(--accent-lime)] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      Open Signature Pass
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}

                  {booking.latestTransaction ? (
                    <a
                      href={`/api/bookings/${booking.id}/receipt?format=html`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
                    >
                      <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                      Receipt
                    </a>
                  ) : null}

                  {booking.canCancel ? (
                    <CancelBookingButton
                      bookingId={booking.id}
                      bookingRef={booking.bookingRef}
                      isPaidOnline={Boolean(
                        booking.latestTransaction &&
                          ["captured", "partially_refunded"].includes(
                            booking.latestTransaction.status,
                          ),
                      )}
                      maxRefundableInr={
                        booking.refundEligibility?.maxRefundableInr ?? null
                      }
                      policyTierLabel={
                        booking.refundEligibility?.policyTier ?? null
                      }
                    />
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Reveal delay={0.06}>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-10 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#101317] text-[var(--accent-lime)]">
              <CalendarCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
              No bookings or passes yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
              Reserve an experience in Vijayawada to generate your personalised
              DESTIVA Signature digital pass and QR code.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/explore"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#101317] px-5 py-2 text-xs font-semibold text-[#F5F2EB] transition-colors hover:bg-[var(--accent-coral)] hover:text-[#101317]"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Explore experiences
              </Link>
              <Link
                href="/saved"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
              >
                View saved list
              </Link>
            </div>
          </div>
        </Reveal>
      )}

      {/* Facility Slot Reservations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
              <Building2 className="h-4 w-4 text-[var(--accent-coral)]" aria-hidden="true" />
              Recurring Turf &amp; Court Slot Reservations
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Hourly sports pitch and studio slot reservations managed separately from event passes.
            </p>
          </div>
          <Link
            href="/venues"
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
          >
            Browse venues
          </Link>
        </div>

        {venueReservations.length > 0 ? (
          <div className="space-y-3">
            {venueReservations.map((res) => (
                <article
                  key={res.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                        {res.reservationRef}
                      </span>
                      <span
                        className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          res.status === "confirmed"
                            ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                            : "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                        }`}
                      >
                        {res.status}
                      </span>
                    </div>
                    <h3 className="font-heading text-base font-bold text-[var(--text-primary)]">
                      <Link
                        href={`/venues/${res.venueSlug}`}
                        className="hover:underline"
                      >
                        {res.venueName} — {res.facilityName}
                      </Link>
                    </h3>
                    <p className="text-[var(--text-secondary)]">
                      {res.slotDate} · {res.startTime}–{res.endTime} IST ·{" "}
                      {res.priceInr === 0
                        ? "Free"
                        : `₹${res.priceInr} (${res.paymentStatus.replace(/_/g, " ")})`}
                    </p>
                  </div>

                  {res.canCancel ? (
                    <CancelVenueReservationButton reservationId={res.id} />
                  ) : null}
                </article>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6 text-center text-xs text-[var(--text-muted)]">
            No turf or studio slot reservations yet.{" "}
            <Link href="/venues" className="font-semibold text-[var(--accent-coral-ink)] hover:underline">
              Explore sports venues
            </Link>
          </p>
        )}
      </section>

      <NotificationCenter
        audience="attendee"
        title="Booking & Pass Updates"
        subtitle="Confirmations, digital pass readiness, cancellation notices, schedule updates, and event reminders."
      />
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <BookingsContent />
    </Suspense>
  );
}
