import { ArrowLeft, CreditCard, ExternalLink, MapPin, Receipt } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CancelBookingButton } from "@/components/bookings/cancel-booking-button";
import { SignatureTicketCard } from "@/components/tickets/signature-ticket-card";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { buildVenueMapLinks } from "@/lib/maps/links";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getBookingDetailForUser } from "@/server/modules/bookings/service";
import { formatEventSchedule } from "@/server/modules/discovery/availability";

async function BookingDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [{ id }, { user }] = await Promise.all([
    params,
    requirePageRole(undefined, "/bookings"),
  ]);

  const db = await getDb();
  await ensureSeeded(db);

  const booking = await getBookingDetailForUser(db, user.userId, id);
  if (!booking) {
    notFound();
  }

  const { dateLabel, timeRangeLabel } = formatEventSchedule(
    booking.event.startAt.toISOString(),
    booking.event.endAt.toISOString(),
    booking.event.timezone,
  );

  const mapLinks = buildVenueMapLinks({
    mapUrl: booking.event.mapUrl,
    latitude: booking.event.latitude,
    longitude: booking.event.longitude,
    label: `${booking.event.venueName}, ${booking.event.cityName}`,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to My bookings
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`/api/bookings/${booking.id}/receipt?format=html`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
          >
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            Download / Print Receipt
          </a>

          <Link
            href={`/events/${booking.event.slug}`}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
          >
            Event page
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>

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
              maxRefundableInr={booking.refundEligibility?.maxRefundableInr ?? null}
              policyTierLabel={booking.refundEligibility?.policyTier ?? null}
            />
          ) : null}
        </div>
      </div>

      {booking.status === "awaiting_payment" || booking.status === "failed" ? (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-5 text-sm text-[var(--text-primary)] sm:flex-row sm:items-center"
        >
          <div>
            <p className="font-bold">
              {booking.status === "awaiting_payment"
                ? `Payment Pending for ${booking.bookingRef}`
                : `Payment Failed for ${booking.bookingRef}`}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              No digital QR entry pass is issued until payment is cryptographically verified by the gateway.
            </p>
          </div>
          <Link
            href={`/checkout/${booking.event.slug}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-coral)] px-4 py-2 text-xs font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)]"
          >
            <CreditCard className="h-3.5 w-3.5" />
            {booking.status === "awaiting_payment" ? "Complete Payment" : "Retry Checkout"}
          </Link>
        </div>
      ) : null}

      {booking.latestTransaction || booking.refunds.length > 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono-tech font-bold text-[var(--text-primary)]">
                Payment Ledger · {booking.receiptNumber ?? booking.bookingRef}
              </p>
              <p className="text-[var(--text-secondary)]">
                Total: ₹{booking.totalAmountInr} · Status:{" "}
                <strong className="uppercase">
                  {booking.paymentStatus.replace(/_/g, " ")}
                </strong>
                {booking.latestTransaction?.gatewayPaymentId
                  ? ` · Gateway Payment: ${booking.latestTransaction.gatewayPaymentId}`
                  : ""}
              </p>
            </div>
          </div>
          {booking.refunds.length > 0 ? (
            <ul className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
              {booking.refunds.map((rf) => (
                <li
                  key={rf.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-mono-tech">
                    {rf.refundRef} · ₹{rf.amountInr} ({rf.policyTier})
                  </span>
                  <span className="font-mono-tech rounded-full bg-[#101317] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-lime)]">
                    {rf.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {booking.status === "cancelled" ? (
        <div
          role="alert"
          className="rounded-2xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-4 text-sm text-[var(--status-danger-fg)]"
        >
          <p className="font-bold">
            Booking {booking.bookingRef} is cancelled
          </p>
          <p className="mt-0.5 text-xs">
            {booking.cancellationReason ??
              "Digital QR passes below have been voided and will be rejected at entry."}
          </p>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        {booking.tickets.map((ticket) => (
          <SignatureTicketCard
            key={ticket.id}
            ticket={ticket}
            totalInBooking={booking.quantity}
            bookingRef={booking.bookingRef}
            event={{
              title: booking.event.title,
              slug: booking.event.slug,
              startLabel: dateLabel,
              timeLabel: timeRangeLabel,
              venueName: booking.event.venueName,
              address: booking.event.address,
              cityName: booking.event.cityName,
              latitude: booking.event.latitude,
              longitude: booking.event.longitude,
              mapUrl: booking.event.mapUrl,
              localityLabel: booking.event.localityName
                ? `${booking.event.localityName}, ${booking.event.cityName}`
                : booking.event.cityName,
              posterUrl: booking.event.posterUrl,
              categoryName: booking.event.categoryName,
              categorySlug: booking.event.categorySlug,
              organizerName: booking.event.organizerName,
            }}
          />
        ))}
      </div>

      {mapLinks ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 text-xs text-[var(--text-secondary)]">
          <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <MapPin className="h-4 w-4 text-[var(--accent-coral)]" aria-hidden="true" />
            {booking.event.venueName} — {booking.event.address}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {mapLinks.googleMapsUrl ? (
              <a
                href={mapLinks.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
              >
                Google Maps
              </a>
            ) : null}
            {mapLinks.appleMapsUrl ? (
              <a
                href={mapLinks.appleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
              >
                Apple Maps
              </a>
            ) : null}
            {mapLinks.mapplsUrl ? (
              <a
                href={mapLinks.mapplsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
              >
                Mappls India
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function BookingPassPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
      }
    >
      <BookingDetailContent params={params} />
    </Suspense>
  );
}
