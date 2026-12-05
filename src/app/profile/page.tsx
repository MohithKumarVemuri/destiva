import {
  ArrowRight,
  Building2,
  Globe,
  LayoutGrid,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { ROLE_LABELS } from "@/server/modules/auth/rbac";

async function ProfileContent() {
  const { user } = await requirePageRole(undefined, "/profile");
  const isOrganiser =
    user.roles.includes("organiser") || user.roles.includes("admin");
  const isVenueManager =
    user.roles.includes("venue_manager") || user.roles.includes("admin");
  const isAdmin = user.roles.includes("admin");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] font-display text-xl font-bold text-[var(--text-inverse)]">
            {user.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-bold text-[var(--text-primary)]">
                {user.displayName}
              </h1>
              {user.isDemoAccount ? (
                <span className="rounded-sm border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-gold-ink)]">
                  Sample Account
                </span>
              ) : null}
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{user.email}</p>
          </div>
        </div>
        <SignOutButton />
      </div>

      {/* Account Details */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Verified Access Roles
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {user.roles.map((role) => (
              <span
                key={role}
                className="rounded-sm border border-[#C8D8CE] bg-[var(--bg-secondary)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-primary)]"
              >
                {ROLE_LABELS[role]}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            Elevated roles are verified and enforced server-side.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Location &amp; Language
          </h2>
          <div className="mt-3 space-y-2.5 text-sm text-[var(--text-secondary)]">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[var(--accent-coral)]" />
              <span className="font-medium text-[var(--text-primary)]">
                {user.localityName
                  ? `${user.localityName}, ${user.cityName ?? "Vijayawada"}`
                  : user.cityName ?? "Vijayawada"}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[var(--brand-primary)]" />
              <span>
                Interface:{" "}
                {user.preferredLanguage === "te" ? "Telugu" : "English"}
              </span>
            </p>
          </div>
        </div>
      </div>

      {!isOrganiser ? (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
              Host experiences in {user.cityName ?? "Vijayawada"}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Set up an organiser profile to draft, submit, and publish sports
              sessions, workshops, and community meetups on DESTIVA.
            </p>
          </div>
          <Link
            href="/organiser/onboarding"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
          >
            <span>Become an organiser</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {isOrganiser || isVenueManager || isAdmin ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-heading text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Role Workspaces
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Protected on the server via role-based access control.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {isOrganiser ? (
              <Link
                href="/organiser"
                className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 transition-colors hover:border-[var(--brand-primary)]"
              >
                <LayoutGrid className="h-5 w-5 text-[var(--brand-primary)]" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Organiser
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Listings &amp; publishing
                  </p>
                </div>
              </Link>
            ) : null}
            {isVenueManager ? (
              <Link
                href="/venue"
                className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 transition-colors hover:border-[var(--brand-primary)]"
              >
                <Building2 className="h-5 w-5 text-[var(--brand-primary)]" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Venue
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Turfs, courts &amp; slots
                  </p>
                </div>
              </Link>
            ) : null}
            {isAdmin ? (
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 transition-colors hover:border-[var(--brand-primary)]"
              >
                <ShieldCheck className="h-5 w-5 text-[var(--accent-coral)]" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Admin
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Moderation &amp; audit
                  </p>
                </div>
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
