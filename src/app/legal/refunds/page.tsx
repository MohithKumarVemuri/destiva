import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { LegalDraftBanner } from "../terms/page";

export default function RefundsPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB] sm:p-8">
        <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
          <RotateCcw className="h-3.5 w-3.5" />
          Cancellations &amp; Refunds
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
          DESTIVA Cancellation &amp; Refund Policy
        </h1>
        <p className="mt-1 text-xs text-[var(--text-on-dark-muted)]">
          Applies to confirmed bookings, venue reservations, and organiser cancellations in INR.
        </p>
      </div>

      <LegalDraftBanner />

      <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6 text-sm leading-relaxed text-[var(--text-secondary)] sm:p-8">
        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            1. Attendee-Initiated Cancellations
          </h2>
          <p>
            Refund eligibility depends on timing relative to the event start time and the host&apos;s published cancellation window:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>More than 24 hours before event start: eligible for full refund under standard platform rules (unless explicitly marked non-refundable).</li>
            <li>Between 4 hours and 24 hours before event start: partial refund tier (50%) where enabled.</li>
            <li>Within 4 hours of event start, after event completion, or once a QR pass has been checked in: non-refundable.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            2. Organiser or Weather Cancellations
          </h2>
          <p>
            If an organiser cancels a listing, bookings transition to cancelled/refund-eligible status automatically and attendees receive priority in-app/email updates.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            3. Settlement Method &amp; Timelines
          </h2>
          <p>
            Approved refunds are returned to the original payment source via Razorpay reconciliation. Currently, DESTIVA operates in sandbox verification mode; no live INR charges occur until production gateway onboarding is completed and activated.
          </p>
        </section>

        <div className="border-t border-[var(--border-subtle)] pt-4 text-xs">
          Review your active passes and request eligible cancellations from{" "}
          <Link href="/bookings" className="font-semibold text-[var(--brand-primary)] underline underline-offset-4">
            My Bookings
          </Link>
          .
        </div>
      </div>
    </div>
  );
}
