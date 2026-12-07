import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrganiserOnboardingForm } from "@/components/organiser/onboarding-form";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getOrganizerForUser } from "@/server/modules/organiser/service";
import { getCitiesWithLocalities } from "@/server/modules/taxonomy/service";

async function OnboardingContent() {
  await connection();
  const { user } = await requirePageRole(undefined, "/organiser/onboarding");

  const db = await getDb();
  await ensureSeeded(db);

  const [existing, cities] = await Promise.all([
    getOrganizerForUser(db, user.userId),
    getCitiesWithLocalities(db, false),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href={existing ? "/organiser" : "/profile"}
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--brand-primary)] hover:text-[var(--accent-coral)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {existing ? "Back to Organiser workspace" : "Back to Profile"}
      </Link>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="border-b border-[var(--border-subtle)] pb-5">
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--accent-coral)]">
            Host Onboarding · Vijayawada Pilot
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
            {existing ? "Organiser profile" : `Host on ${brandConfig.name}`}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {existing
              ? "Update your organisation details and operating neighbourhoods. Verification is managed by platform moderators."
              : "Tell us about your events, sports sessions, or community group to start drafting and publishing local experiences."}
          </p>
        </div>

        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs text-[var(--text-secondary)]">
          <p className="font-heading text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--text-primary)]">
            Organiser &amp; Venue Verification Checklist
          </p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <li>1. Verified identity &amp; reachable local phone/email</li>
            <li>2. Venue or organiser authority confirmation</li>
            <li>3. Genuine facility/event photography &amp; exact Vijayawada map pin</li>
            <li>4. Accurate INR pricing, slot capacity &amp; cutoff rules</li>
            <li>5. Clear cancellation &amp; refund policy commitment</li>
            <li>6. Active attendee support contact &amp; QR check-in readiness</li>
          </ul>
        </div>

        <div className="mt-6">
          <OrganiserOnboardingForm
            existing={existing}
            cities={cities}
            defaultCitySlug={user.citySlug ?? brandConfig.defaultCitySlug}
            defaultContactName={user.displayName}
            defaultContactEmail={user.email}
          />
        </div>
      </div>
    </div>
  );
}

export default function OrganiserOnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
