"use client";

import {
  Award,
  Bell,
  Check,
  Copy,
  Gift,
  Loader2,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { PublicEventCardDto } from "@/server/modules/discovery/types";
import type { ReferralDashboardDto } from "@/server/modules/growth/referrals";
import type {
  LoyaltyBadgeDto,
  NotificationPreferencesDto,
} from "@/server/modules/growth/retention-loyalty";

interface ProfileGrowthPanelProps {
  referral: ReferralDashboardDto;
  badges: LoyaltyBadgeDto[];
  verifiedStats: {
    verifiedBookingsCount: number;
    verifiedCheckInsCount: number;
    distinctLocalitiesCount: number;
  };
  initialPrefs: NotificationPreferencesDto;
  recentlyViewed: PublicEventCardDto[];
  recommendations: PublicEventCardDto[];
}

export function ProfileGrowthPanel({
  referral,
  badges,
  verifiedStats,
  initialPrefs,
  recentlyViewed,
  recommendations,
}: ProfileGrowthPanelProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferencesDto>(initialPrefs);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  async function copyReferralInvite() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://destiva.in";
    const fullUrl = `${origin}${referral.sharePath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore copy fallback
    }
  }

  async function togglePref(key: keyof NotificationPreferencesDto) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSavingPrefs(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/growth/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (res.ok) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2000);
      }
    } finally {
      setSavingPrefs(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Verified Loyalty Milestones & Badges */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
              <Award className="h-4 w-4 text-[var(--accent-coral)]" />
              Verified Participation Badges &amp; Milestones
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Earned strictly from verified bookings, venue check-ins, and qualified referrals — never from cancelled passes.
            </p>
          </div>
          <div className="font-mono-tech flex gap-3 text-[11px] text-[var(--text-muted)]">
            <span>{verifiedStats.verifiedBookingsCount} bookings</span>
            <span>{verifiedStats.verifiedCheckInsCount} check-ins</span>
            <span>{verifiedStats.distinctLocalitiesCount} areas</span>
          </div>
        </div>

        {badges.length > 0 ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {badges.map((b) => (
              <div
                key={b.badgeCode}
                className="rounded-xl border border-[#153D32]/20 bg-[#E6ECE8]/50 p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#153D32]">{b.title}</p>
                  <span className="font-mono-tech rounded-full bg-[#101317] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-lime)]">
                    Unlocked
                  </span>
                </div>
                <p className="mt-1 text-[var(--text-secondary)]">{b.description}</p>
                <p className="mt-1.5 font-semibold text-[var(--text-primary)]">
                  Perk: {b.perkLabel}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-[var(--text-secondary)]">
            Complete your first verified experience or venue QR check-in to unlock city explorer milestones.
          </p>
        )}
      </section>

      {/* Referral Engine */}
      <section className="rounded-2xl border border-[var(--border-dark)] bg-[#101317] p-6 text-[#F5F2EB]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-lime)]">
              <Gift className="h-3 w-3" />
              Invite Friends · Referrals
            </span>
            <h2 className="mt-2 font-display text-lg font-bold">
              Your Referral Code:{" "}
              <span className="font-mono-tech text-[var(--accent-lime)]">
                {referral.referralCode}
              </span>
            </h2>
            <p className="mt-1 max-w-xl text-xs text-[#CBD3DA]">
              {referral.policyNotice}
            </p>
          </div>

          <button
            type="button"
            onClick={copyReferralInvite}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--accent-lime)] px-4 text-xs font-bold text-[#101317] hover:bg-white"
          >
            {copiedCode ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied invite URL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy invite link
              </>
            )}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3">
            <p className="text-[var(--text-on-dark-muted)]">Attributed Signups</p>
            <p className="mt-1 font-display text-xl font-bold">
              {referral.stats.totalAttributed}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3">
            <p className="text-[var(--text-on-dark-muted)]">Qualified &amp; Verified</p>
            <p className="mt-1 font-display text-xl font-bold text-[var(--accent-lime)]">
              {referral.stats.qualifiedOrRewarded}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-dark)] bg-[#171E25] p-3">
            <p className="text-[var(--text-on-dark-muted)]">Pending First Booking</p>
            <p className="mt-1 font-display text-xl font-bold">
              {referral.stats.pendingQualification}
            </p>
          </div>
        </div>

        {referral.history.length > 0 ? (
          <ul className="mt-4 space-y-2 border-t border-[var(--border-dark)] pt-3 text-xs">
            {referral.history.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 text-[#CBD3DA]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                  {item.maskedInvitee}
                </span>
                <span className="font-mono-tech text-[11px] uppercase">
                  {item.status.replace(/_/g, " ")}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Notification & Retention Consent Preferences */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
              <Bell className="h-4 w-4 text-[var(--accent-coral)]" />
              Retention &amp; Digest Notification Preferences
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Control personalised weekly discovery, saved alerts, and nudges.
            </p>
          </div>
          {savingPrefs ? (
            <Loader2 className="h-4 w-4 animate-spin text-[var(--text-muted)]" />
          ) : savedNotice ? (
            <span className="text-xs font-semibold text-[#153D32]">
              Preferences saved
            </span>
          ) : null}
        </div>

        <div className="mt-4 space-y-2.5 text-xs">
          {[
            {
              key: "weeklyDigestOptIn" as const,
              title: "Weekly City Discovery Digest",
              desc: "One summary per week with upcoming experiences in your city.",
            },
            {
              key: "savedUpdatesOptIn" as const,
              title: "Saved Experience Alerts",
              desc: "Notify when events on your Saved list start soon or change.",
            },
            {
              key: "reengagementOptIn" as const,
              title: "Personalised Re-engagement Suggestions",
              desc: "Occasional reminder when new spots open matching your views.",
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-3"
            >
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  {item.title}
                </p>
                <p className="text-[var(--text-secondary)]">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={() => void togglePref(item.key)}
                className="h-4 w-4 accent-[#101317]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Recently Viewed & Personalised Picks */}
      {(recentlyViewed.length > 0 || recommendations.length > 0) ? (
        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-coral)]" />
            {recentlyViewed.length > 0
              ? "Recently Viewed & Recommended For You"
              : "Recommended Based on Your City"}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {(recentlyViewed.length > 0 ? recentlyViewed : recommendations)
              .slice(0, 4)
              .map((ev) => (
                <Link
                  key={ev.id}
                  href={`/events/${ev.slug}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-white p-3.5 text-xs hover:border-[#101317]"
                >
                  <div className="min-w-0">
                    <p className="font-mono-tech text-[10px] uppercase text-[var(--accent-coral-ink)]">
                      {ev.category.name} · {ev.localityName ?? ev.cityName}
                    </p>
                    <p className="truncate font-semibold text-[var(--text-primary)]">
                      {ev.title}
                    </p>
                  </div>
                  <span className="font-mono-tech shrink-0 text-[11px] font-bold">
                    {ev.priceMode === "free" ? "Free" : `₹${ev.priceAmountInr ?? 0}`}
                  </span>
                </Link>
              ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
