import Link from "next/link";
import { Lock } from "lucide-react";
import { LegalDraftBanner } from "../terms/page";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB] sm:p-8">
        <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
          <Lock className="h-3.5 w-3.5" />
          Privacy &amp; Cookies
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">
          DESTIVA Privacy Notice &amp; Data Protection
        </h1>
        <p className="mt-1 text-xs text-[var(--text-on-dark-muted)]">
          Structured for India DPDP Act 2023 alignment · Pending legal counsel sign-off.
        </p>
      </div>

      <LegalDraftBanner />

      <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6 text-sm leading-relaxed text-[var(--text-secondary)] sm:p-8">
        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            1. Data We Collect &amp; Minimisation
          </h2>
          <p>
            DESTIVA collects only data needed to operate accounts, bookings, venue check-ins, and safety moderation: name, email address, city/locality preference, optional profile avatar, booking records, and explicit communication preferences. QR ticket payloads contain opaque cryptographic tokens—never your email or personal phone number.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            2. Strictly Necessary Cookies &amp; Session Storage
          </h2>
          <p>
            We use HttpOnly, SameSite=Lax cookies strictly for authentication and location preferences: <code className="font-mono-tech text-xs">destiva_session</code> (or Supabase Auth session cookies), <code className="font-mono-tech text-xs">destiva_city</code>, and <code className="font-mono-tech text-xs">destiva_locality</code>. We do not embed third-party ad-tech trackers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            3. Opt-In Retention Communications
          </h2>
          <p>
            Weekly city digests, saved event alerts, and re-engagement nudges are strictly controlled by your switches on the{" "}
            <Link href="/profile" className="font-semibold text-[var(--brand-primary)] underline underline-offset-4">
              Profile page
            </Link>
            . Disabling any toggle stops future notifications for that category immediately.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            4. Account Deactivation &amp; Grievance Redressal
          </h2>
          <p>
            Users may deactivate and anonymise their profile directly from{" "}
            <Link href="/profile" className="font-semibold text-[var(--brand-primary)] underline underline-offset-4">
              Profile Settings
            </Link>{" "}
            once active upcoming bookings or host obligations are settled, while immutable financial receipts and security audit trails are retained solely as required by accounting laws.
          </p>
          <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-primary)]">
            <strong>Support &amp; Grievance Officer Desk (Pre-Launch Configuration):</strong> Official registered office address and appointed Grievance Officer contact details (per Consumer Protection E-Commerce Rules &amp; DPDP Act 2023) must be published here before live commercial activation. Placeholder desk: <code className="font-mono-tech">support@destiva.in</code>.
          </p>
        </section>
      </div>
    </div>
  );
}
