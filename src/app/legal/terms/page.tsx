import Link from "next/link";
import { AlertTriangle, ShieldCheck } from "lucide-react";

export function LegalDraftBanner() {
  return (
    <div className="rounded-xl border border-[#E5C17B] bg-[#FDF6E7] p-4 text-xs leading-relaxed text-[#5D4214]">
      <p className="flex items-center gap-2 font-semibold uppercase tracking-[0.06em]">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        Operational Draft — Legal Counsel Review Required
      </p>
      <p className="mt-1">
        This document outlines DESTIVA&apos;s intended platform rules for consumer, organiser, and venue operations in India. It must be reviewed, localised, and formally approved by qualified legal counsel before activating live commercial payments.
      </p>
    </div>
  );
}

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB] sm:p-8">
        <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Terms of Service
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
          DESTIVA Terms of Use &amp; Marketplace Rules
        </h1>
        <p className="mt-1 text-xs text-[var(--text-on-dark-muted)]">
          Applies to Explorers, Event Organisers, and Venue Operators across Vijayawada and expansion cities.
        </p>
      </div>

      <LegalDraftBanner />

      <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6 text-sm leading-relaxed text-[var(--text-secondary)] sm:p-8">
        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            1. Platform Role &amp; Marketplace Structure
          </h2>
          <p>
            DESTIVA operates as a discovery, booking, digital pass issuance, and venue slot coordination intermediary connecting consumers with independent local organisers and sports/cultural venues. Each verified organiser and venue remains solely responsible for safe physical delivery, facility standards, local permissions, and regulatory compliance of listed experiences.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            2. Digital Passes, Capacity &amp; Gate Verification
          </h2>
          <p>
            Bookings are valid only once confirmed by the server (and after server-verified payment capture for paid events). Each pass carries a cryptographically opaque single-use QR token checked in atomically at venue entry. Copying, forging, reselling, or attempting automated bulk reservation abuses violates these terms and may result in pass invalidation and account suspension.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            3. Organiser &amp; Venue Obligations
          </h2>
          <p>
            Supply accounts require administrative verification before public publishing. Organisers must keep capacity, venue addresses, pricing, safety guidance, and cancellation notices accurate and up to date, and must honour verified attendee bookings or process timely refunds upon event cancellation.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            4. Social Plans, Referrals &amp; Fair Use
          </h2>
          <p>
            Referral rewards are currently non-monetary recognition perks and strictly exclude self-referrals, duplicate accounts, and cancelled bookings. Creating a social group plan does not reserve event tickets independently; each participant remains bound by experience capacity and checkout rules.
          </p>
        </section>

        <div className="flex flex-wrap gap-4 border-t border-[var(--border-subtle)] pt-4 text-xs font-semibold text-[var(--brand-primary)]">
          <Link href="/legal/privacy" className="underline underline-offset-4">
            Privacy &amp; Cookie Policy
          </Link>
          <Link href="/legal/refunds" className="underline underline-offset-4">
            Cancellation &amp; Refund Policy
          </Link>
        </div>
      </div>
    </div>
  );
}
