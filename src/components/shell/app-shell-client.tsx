"use client";

import {
  Bookmark,
  Building2,
  CalendarCheck,
  Compass,
  LayoutGrid,
  Search,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { BrandLogo } from "@/components/brand/brand-logo";
import { LocationSelector } from "@/components/shell/location-selector";
import { brandConfig } from "@/config/brand";
import type { AuthenticatedUser } from "@/server/modules/auth/session";
import type {
  CityWithLocalities,
  LocalitySummary,
} from "@/server/modules/taxonomy/service";

interface AppShellClientProps {
  children: ReactNode;
  user: AuthenticatedUser | null;
  cities: CityWithLocalities[];
  selectedCity: CityWithLocalities | null;
  selectedLocality: LocalitySummary | null;
  isDemoMode: boolean;
}

const ATTENDEE_NAV = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/explore", label: "Explore", icon: Search },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/bookings", label: "Bookings", icon: CalendarCheck },
  { href: "/profile", label: "Profile", icon: User },
] as const;

export function AppShellClient({
  children,
  user,
  cities,
  selectedCity,
  selectedLocality,
  isDemoMode,
}: AppShellClientProps) {
  const pathname = usePathname();
  const roles = user?.roles ?? [];
  const isOrganiser = roles.includes("organiser") || roles.includes("admin");
  const isVenueManager =
    roles.includes("venue_manager") || roles.includes("admin");
  const isAdmin = roles.includes("admin");

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Compact Precision Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo />
            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--border-subtle)] sm:inline-block"
            />
            <LocationSelector
              cities={cities}
              selectedCity={selectedCity}
              selectedLocality={selectedLocality}
            />
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden h-full items-center gap-6 md:flex"
          >
            {ATTENDEE_NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative inline-flex h-full items-center px-1 text-[13px] font-medium transition-colors ${
                    active
                      ? "font-semibold text-[var(--brand-primary)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item.label}
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--brand-primary)]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isOrganiser ? (
              <Link
                href="/organiser"
                className="hidden items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] lg:inline-flex"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Organiser
              </Link>
            ) : null}
            {isVenueManager ? (
              <Link
                href="/venue"
                className="hidden items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] lg:inline-flex"
              >
                <Building2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                Venue
              </Link>
            ) : null}
            {isAdmin ? (
              <Link
                href="/admin"
                className="hidden items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] lg:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                Admin
              </Link>
            ) : null}

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[var(--brand-primary)] text-[11px] font-bold text-[var(--text-inverse)]">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {user.displayName}
                  </span>
                </Link>
                <div className="hidden sm:block">
                  <SignOutButton variant="ghost" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/auth/login"
                  className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] sm:text-[13px]"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/register"
                  className="hidden min-h-[36px] items-center rounded-md bg-[var(--brand-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-inverse)] transition-colors hover:bg-[var(--brand-primary-hover)] sm:inline-flex sm:text-[13px]"
                >
                  Join
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 pb-24 sm:px-6 md:pb-14 lg:px-8">
        {children}
      </main>

      {/* Editorial Brand Footer */}
      <footer className="hidden border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] md:block">
        <div className="mx-auto max-w-7xl px-6 py-10 lg:px-8">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <BrandLogo showTagline />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[var(--text-secondary)]">
                {brandConfig.supportingLine} Curated local sports turfs, live
                music, community circles, and workshops — starting in{" "}
                {selectedCity?.name ?? "Vijayawada"}.
              </p>
              {isDemoMode ? (
                <span className="mt-3 inline-flex items-center rounded-sm border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-gold-ink)]">
                  Sample Vijayawada catalogue active
                </span>
              ) : null}
            </div>

            <div className="md:col-span-3">
              <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Vijayawada Hubs
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-secondary)]">
                <li>
                  <Link href="/explore?locality=benz-circle" className="hover:text-[var(--brand-primary)]">
                    Benz Circle
                  </Link>
                </li>
                <li>
                  <Link href="/explore?locality=mg-road" className="hover:text-[var(--brand-primary)]">
                    MG Road
                  </Link>
                </li>
                <li>
                  <Link href="/explore?locality=patamata" className="hover:text-[var(--brand-primary)]">
                    Patamata
                  </Link>
                </li>
                <li>
                  <Link href="/explore?locality=labbipet" className="hover:text-[var(--brand-primary)]">
                    Labbipet
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Discover
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-secondary)]">
                <li>
                  <Link href="/explore?date=today" className="hover:text-[var(--brand-primary)]">
                    Happening today
                  </Link>
                </li>
                <li>
                  <Link href="/explore?date=weekend" className="hover:text-[var(--brand-primary)]">
                    This weekend
                  </Link>
                </li>
                <li>
                  <Link href="/explore?price=free" className="hover:text-[var(--brand-primary)]">
                    Free experiences
                  </Link>
                </li>
                <li>
                  <Link href="/categories/sports" className="hover:text-[var(--brand-primary)]">
                    Sports &amp; turfs
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Platform
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-secondary)]">
                <li>
                  <Link href="/organiser/onboarding" className="hover:text-[var(--brand-primary)]">
                    Host on {brandConfig.name}
                  </Link>
                </li>
                <li>
                  <Link href="/saved" className="hover:text-[var(--brand-primary)]">
                    Saved list
                  </Link>
                </li>
                <li>
                  <Link href="/profile" className="hover:text-[var(--brand-primary)]">
                    Account
                  </Link>
                </li>
                <li>
                  <Link href="/auth/login" className="hover:text-[var(--brand-primary)]">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid grid-cols-5">
          {ATTENDEE_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "font-semibold text-[var(--brand-primary)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 top-0 h-[2px] bg-[var(--brand-primary)]"
                  />
                ) : null}
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
