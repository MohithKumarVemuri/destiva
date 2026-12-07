"use client";

import {
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  Share2,
  ShieldCheck,
  Ticket,
  Users,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicGroupPlanDto } from "@/server/modules/growth/social-groups";

export function GroupPlanClient({ plan }: { plan: PublicGroupPlanDto }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAction(action: "join" | "leave" | "cancel_plan") {
    if (!plan.viewer.isAuthenticated) {
      router.push(
        `/auth/login?next=${encodeURIComponent(`/plans/${plan.planCode}`)}`,
      );
      return;
    }
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(`/api/growth/plans/${plan.planCode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to update plan participation.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while updating group plan.");
    } finally {
      setBusy(false);
    }
  }

  async function copyInviteLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      await fetch("/api/growth/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: plan.event.id, channel: "group_plan" }),
      });
    } catch {
      // Ignore clipboard permission errors
    }
  }

  const isGoing = plan.viewer.rsvpStatus === "going";
  const isClosed = plan.status === "cancelled" || plan.status === "completed";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-lime-soft)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
            <Users className="h-3.5 w-3.5" />
            Group Lobby · {plan.planCode}
          </span>
          <span className="font-mono-tech rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-3 py-1 text-[10px] font-semibold uppercase">
            {plan.status} · {plan.goingCount}/{plan.maxParticipants} going
          </span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
          {plan.title}
        </h1>
        <p className="mt-1 text-sm text-[#CBD3DA]">
          For{" "}
          <Link
            href={`/events/${plan.event.slug}`}
            className="font-semibold text-[var(--accent-lime)] underline-offset-4 hover:underline"
          >
            {plan.event.title}
          </Link>{" "}
          at {plan.event.venueName} ({plan.event.localityName ?? plan.event.cityName})
        </p>

        {plan.note ? (
          <p className="mt-3 rounded-xl border border-[var(--border-dark)] bg-[#171E25] px-3.5 py-2.5 text-xs text-[#CBD3DA]">
            Host note: {plan.note}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2.5">
          {!isClosed ? (
            !isGoing ? (
              <button
                type="button"
                disabled={busy || plan.spotsRemainingInGroup <= 0}
                onClick={() => handleAction("join")}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--accent-lime)] px-5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-white disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
                {plan.viewer.isAuthenticated
                  ? plan.spotsRemainingInGroup <= 0
                    ? "Group full"
                    : "Join this plan"
                  : "Sign in to join"}
              </button>
            ) : !plan.viewer.isCreator ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction("leave")}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-4 text-xs font-semibold text-[#F5F2EB] hover:border-red-400"
              >
                Leave group
              </button>
            ) : null
          ) : null}

          {plan.viewer.hasConfirmedBooking && plan.viewer.viewerBookingId ? (
            <Link
              href={`/bookings/${plan.viewer.viewerBookingId}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-coral)] px-5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317]"
            >
              <Ticket className="h-4 w-4" />
              Open Your Pass
            </Link>
          ) : plan.event.availabilityCanBook && !isClosed ? (
            <Link
              href={`/checkout/${plan.event.slug}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent-coral)] px-5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
            >
              <CreditCard className="h-4 w-4" />
              {plan.event.priceMode === "free"
                ? "Reserve your free spot"
                : `Book your own pass · ₹${plan.event.priceAmountInr ?? 0}`}
            </Link>
          ) : null}

          <button
            type="button"
            onClick={copyInviteLink}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--border-dark-strong)] bg-[#1B222A] px-4 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-lime)]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                Copied invite
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                Copy invite link
              </>
            )}
          </button>

          {plan.viewer.isCreator && !isClosed ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction("cancel_plan")}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/15 px-4 text-xs font-semibold text-red-200 hover:bg-red-500/25"
            >
              <XCircle className="h-3.5 w-3.5" />
              Cancel group plan
            </button>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 md:col-span-7">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Group Participants ({plan.goingCount} / {plan.maxParticipants})
          </h2>
          <ul className="space-y-2.5 text-xs">
            {plan.participants.map((p, idx) => (
              <li
                key={`${p.displayName}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#101317] font-bold text-[var(--accent-lime)]">
                    {p.displayName.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {p.displayName}
                    </p>
                    <p className="text-[11px] capitalize text-[var(--text-muted)]">
                      {p.role === "host" ? "Group coordinator" : "Friend / participant"}
                    </p>
                  </div>
                </div>
                {p.hasConfirmedBooking ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-success-bg)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--status-success-fg)]">
                    <CheckCircle2 className="h-3 w-3" />
                    Pass confirmed
                  </span>
                ) : (
                  <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                    Joined lobby
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-xs md:col-span-5">
          <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold text-[var(--text-primary)]">
            <ShieldCheck className="h-4 w-4 text-[#153D32]" />
            Booking &amp; Privacy Guarantee
          </h2>
          <p className="leading-relaxed text-[var(--text-secondary)]">
            {plan.paymentResponsibilityNotice}
          </p>
          <p className="leading-relaxed text-[var(--text-muted)]">
            Shareable group links display first names and RSVP counts only. Private ticket QR codes, emails, and receipt details remain strictly private to each owner.
          </p>
        </div>
      </div>
    </div>
  );
}
