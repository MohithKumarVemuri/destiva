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
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { BrandLogo } from "@/components/brand/brand-logo";
import { HeaderNotificationBell } from "@/components/notifications/header-notification-bell";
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
  const prefersReduced = useReducedMotion();
  const { scrollY } = useScroll();
  const [headerHidden, setHeaderHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 24);
    if (prefersReduced) {
      setHeaderHidden(false);
      return;
    }
    const prev = scrollY.getPrevious() ?? 0;
    if (latest > 140 && latest > prev + 6) {
      setHeaderHidden(true);
    } else if (latest < prev - 6 || latest <= 80) {
      setHeaderHidden(false);
    }
  });

  const roles = user?.roles ?? [];
  const isOrganiser = roles.includes("organiser") || roles.includes("admin");
  const isVenueManager =
    roles.includes("venue_manager") || roles.includes("admin");
  const isAdmin = roles.includes("admin");

  const isFullBleedPage =
    pathname === "/" ||
    pathname === "/explore" ||
    pathname.startsWith("/events/") ||
    pathname.startsWith("/categories/");

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Nocturnal Glassmorphic Auto-Hiding Header */}
      <motion.header
        animate={{ y: headerHidden ? "-100%" : "0%" }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className={`sticky top-0 z-30 border-b transition-colors duration-300 ${
          isScrolled
            ? "border-[var(--border-dark-strong)] bg-[#101317]/92 backdrop-blur-md shadow-lg shadow-black/15"
            : "border-[var(--border-dark)] bg-[#101317]"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo tone="light" />
            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--border-dark-strong)] sm:inline-block"
            />
            <LocationSelector
              cities={cities}
              selectedCity={selectedCity}
              selectedLocality={selectedLocality}
            />
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden h-full items-center gap-6 lg:flex"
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
                      ? "font-semibold text-[var(--accent-lime)]"
                      : "text-[var(--text-on-dark-muted)] hover:text-[var(--text-on-dark)]"
                  }`}
                >
                  {item.label}
                  {active ? (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent-lime)]"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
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
                className="hidden items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[var(--surface-slate)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-dark)] transition-colors hover:border-[var(--accent-lime)] lg:inline-flex"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                Organiser
              </Link>
            ) : null}
            {isVenueManager ? (
              <Link
                href="/venue"
                className="hidden items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[var(--surface-slate)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-dark)] transition-colors hover:border-[var(--accent-lime)] lg:inline-flex"
              >
                <Building2 className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                Venue
              </Link>
            ) : null}
            {isAdmin ? (
              <Link
                href="/admin"
                className="hidden items-center gap-1.5 rounded-full border border-[var(--border-dark)] bg-[var(--surface-slate)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-dark)] transition-colors hover:border-[var(--accent-coral)] lg:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                Admin
              </Link>
            ) : null}

            {user ? (
              <div className="flex items-center gap-2">
                <HeaderNotificationBell isOrganiser={isOrganiser} />
                <Link
                  href="/profile"
                  className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-[var(--border-dark-strong)] bg-[var(--surface-slate)] px-2.5 py-1 text-xs font-semibold text-[var(--text-on-dark)] transition-colors hover:border-[var(--accent-lime)]"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-coral)] text-[11px] font-bold text-[var(--surface-midnight)]">
                    {user.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {user.displayName}
                  </span>
                </Link>
                <div className="hidden sm:block">
                  <SignOutButton variant="ghost" tone="dark" />
                </div>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/auth/login"
                  className="inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center rounded-full border border-[var(--border-dark-strong)] bg-transparent px-3.5 py-1.5 text-xs font-semibold text-[var(--text-on-dark)] transition-colors hover:border-[var(--text-on-dark)] sm:text-[13px]"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/register"
                  className="hidden min-h-[36px] shrink-0 whitespace-nowrap items-center rounded-full bg-[var(--accent-coral)] px-4 py-1.5 text-xs font-semibold text-[var(--surface-midnight)] transition-colors hover:bg-[var(--accent-coral-hover)] sm:inline-flex sm:text-[13px]"
                >
                  Join
                </Link>
              </div>
            )}
          </div>
        </div>
      </motion.header>

      <main
        className={
          isFullBleedPage
            ? "flex-1 pb-20 lg:pb-0"
            : "mx-auto w-full max-w-7xl flex-1 px-4 py-8 pb-24 sm:px-6 lg:pb-16 lg:px-8"
        }
      >
        {children}
      </main>

      {/* Editorial Midnight Footer */}
      <footer className="hidden border-t border-[var(--border-dark)] bg-[var(--surface-midnight)] text-[var(--text-on-dark)] lg:block">
        <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-4">
              <BrandLogo showTagline tone="light" />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[var(--text-on-dark-muted)]">
                {brandConfig.supportingLine} Curated local sports turfs, live
                music, community circles, and workshops — launching in{" "}
                {selectedCity?.name ?? "Vijayawada"}.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="font-mono-tech inline-flex items-center rounded-full border border-[var(--border-dark)] bg-[var(--surface-slate)] px-2.5 py-0.5 text-[10px] text-[var(--text-on-dark-muted)]">
                  16.5062° N · 80.6480° E
                </span>
                {isDemoMode ? (
                  <span className="font-mono-tech inline-flex items-center rounded-full border border-[var(--accent-lime)]/30 bg-[var(--accent-lime-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-lime)]">
                    Sample Vijayawada catalogue
                  </span>
                ) : null}
              </div>
            </div>

            <div className="md:col-span-2">
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                Vijayawada Hubs
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-on-dark-muted)]">
                <li>
                  <Link href="/explore?locality=benz-circle" className="hover:text-[var(--accent-lime)]">
                    Benz Circle
                  </Link>
                </li>
                <li>
                  <Link href="/explore?locality=mg-road" className="hover:text-[var(--accent-lime)]">
                    MG Road
                  </Link>
                </li>
                <li>
                  <Link href="/explore?locality=patamata" className="hover:text-[var(--accent-lime)]">
                    Patamata
                  </Link>
                </li>
                <li>
                  <Link href="/explore?locality=labbipet" className="hover:text-[var(--accent-lime)]">
                    Labbipet
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                Discover
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-on-dark-muted)]">
                <li>
                  <Link href="/explore?date=today" className="hover:text-[var(--accent-coral)]">
                    Happening today
                  </Link>
                </li>
                <li>
                  <Link href="/explore?date=weekend" className="hover:text-[var(--accent-coral)]">
                    This weekend
                  </Link>
                </li>
                <li>
                  <Link href="/explore?price=free" className="hover:text-[var(--accent-coral)]">
                    Free experiences
                  </Link>
                </li>
                <li>
                  <Link href="/categories/sports" className="hover:text-[var(--accent-coral)]">
                    Sports &amp; turfs
                  </Link>
                </li>
                <li>
                  <Link href="/venues" className="hover:text-[var(--accent-coral)]">
                    Book venue slots
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                Platform
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-on-dark-muted)]">
                <li>
                  <Link href="/organiser/onboarding" className="hover:text-[var(--accent-lime)]">
                    Host on {brandConfig.name}
                  </Link>
                </li>
                <li>
                  <Link href="/saved" className="hover:text-[var(--accent-lime)]">
                    Saved list
                  </Link>
                </li>
                <li>
                  <Link href="/profile" className="hover:text-[var(--accent-lime)]">
                    Account
                  </Link>
                </li>
                <li>
                  <Link href="/auth/login" className="hover:text-[var(--accent-lime)]">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--text-on-dark-muted)]">
                Trust &amp; Legal
              </p>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[var(--text-on-dark-muted)]">
                <li>
                  <Link href="/legal/terms" className="hover:text-[var(--accent-lime)]">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link href="/legal/privacy" className="hover:text-[var(--accent-lime)]">
                    Privacy &amp; Cookies
                  </Link>
                </li>
                <li>
                  <Link href="/legal/refunds" className="hover:text-[var(--accent-lime)]">
                    Refund Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-end justify-between gap-4 border-t border-[var(--border-dark)] pt-6">
            <p className="font-mono-tech text-[11px] text-[var(--text-on-dark-muted)]">
              {brandConfig.name} · CURATED LOCAL CITY EXPERIENCES
            </p>
            <p
              aria-hidden="true"
              className="font-display text-3xl font-extrabold tracking-[0.18em] text-[var(--accent-coral)]/90 select-none"
            >
              {brandConfig.name}
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile & Tablet Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-dark)] bg-[#101317]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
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
                    ? "font-semibold text-[var(--accent-lime)]"
                    : "text-[var(--text-on-dark-muted)] hover:text-[var(--text-on-dark)]"
                }`}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 top-0 h-[2px] bg-[var(--accent-lime)]"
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
