"use client";

import {
  CheckCircle2,
  Loader2,
  Ticket,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface BookExperienceCardProps {
  eventId: string;
  eventSlug: string;
  priceMode: "free" | "paid" | "enquiry";
  priceAmountInr: number | null;
  availabilityMode: "instant" | "request_only" | "enquiry_only";
  remainingSpots: number | null;
  capacityReliable: boolean;
  isAuthenticated: boolean;
  defaultAttendeeName: string | null;
  hasProfileAvatar: boolean;
  activeBooking: {
    bookingId: string;
    bookingRef: string;
    quantity: number;
    status?: string;
  } | null;
}

export function BookExperienceCard({
  eventId,
  eventSlug,
  priceMode,
  priceAmountInr,
  availabilityMode,
  remainingSpots,
  capacityReliable,
  isAuthenticated,
  defaultAttendeeName,
  hasProfileAvatar,
  activeBooking,
}: BookExperienceCardProps) {
  const router = useRouter();
  const maxSelectable =
    capacityReliable && remainingSpots !== null
      ? Math.max(1, Math.min(4, remainingSpots))
      : 4;

  const [quantity, setQuantity] = useState(1);
  const [attendeeName, setAttendeeName] = useState(defaultAttendeeName ?? "");
  const [showAvatarOnTicket, setShowAvatarOnTicket] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    bookingId: string;
    bookingRef: string;
    status?: string;
  } | null>(activeBooking);

  if (confirmed) {
    const isAwaitingPayment = confirmed.status === "awaiting_payment";
    if (isAwaitingPayment) {
      return (
        <div className="space-y-3 rounded-xl border border-amber-400/40 bg-amber-500/15 p-4 text-[#F5F2EB]">
          <p className="text-xs font-bold">
            Payment pending · {confirmed.bookingRef}
          </p>
          <p className="text-[11px] text-[#CBD3DA]">
            Finish verified Razorpay Sandbox payment to issue your QR entry pass.
          </p>
          <Link
            href={`/checkout/${eventSlug}`}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-coral)] px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
          >
            Complete Payment in Checkout
          </Link>
        </div>
      );
    }

    return (
      <div className="space-y-3 rounded-xl border border-[#C9F36A]/35 bg-[#153D32]/65 p-4 text-[#F5F2EB]">
        <div className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-lime)]"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-bold text-[#F5F2EB]">
              Digital pass issued
            </p>
            <p className="font-mono-tech mt-0.5 text-[11px] text-[var(--accent-lime)]">
              Ref: {confirmed.bookingRef}
            </p>
          </div>
        </div>
        <Link
          href={`/bookings/${confirmed.bookingId}`}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] transition-colors hover:bg-white"
        >
          <Ticket className="h-4 w-4" aria-hidden="true" />
          Open Signature Pass
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push(`/auth/login?next=${encodeURIComponent(`/events/${eventSlug}`)}`);
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          quantity,
          attendeeName: attendeeName.trim() || undefined,
          showAvatarOnTicket,
        }),
      });

      if (res.status === 401) {
        router.push(`/auth/login?next=${encodeURIComponent(`/events/${eventSlug}`)}`);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        booking?: { bookingId: string; bookingRef: string };
        error?: string;
      };

      if (!res.ok || !data.booking) {
        setError(data.error || "Unable to complete booking.");
        return;
      }

      setConfirmed({
        bookingId: data.booking.bookingId,
        bookingRef: data.booking.bookingRef,
      });
      router.refresh();
      router.push(`/bookings/${data.booking.bookingId}`);
    } catch {
      setError("Network error while confirming booking.");
    } finally {
      setSubmitting(false);
    }
  }

  const unitPrice = priceMode === "paid" ? priceAmountInr ?? 0 : 0;
  const totalInr = unitPrice * quantity;
  const requiresPaidCheckout = priceMode === "paid" && unitPrice > 0;

  async function handlePaidOrFreeSubmit(e: FormEvent) {
    if (requiresPaidCheckout) {
      e.preventDefault();
      if (!isAuthenticated) {
        router.push(
          `/auth/login?next=${encodeURIComponent(`/checkout/${eventSlug}?qty=${quantity}`)}`,
        );
        return;
      }
      router.push(`/checkout/${eventSlug}?qty=${quantity}`);
      return;
    }
    return handleSubmit(e);
  }

  return (
    <form onSubmit={handlePaidOrFreeSubmit} className="space-y-3">
      {isAuthenticated ? (
        <div className="space-y-2.5 rounded-xl border border-[var(--border-dark)] bg-[#202A32]/70 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="booking-quantity"
              className="font-medium text-[var(--text-on-dark-muted)]"
            >
              Passes
            </label>
            <select
              id="booking-quantity"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="min-h-[34px] rounded-lg border border-[var(--border-dark-strong)] bg-[#101317] px-2.5 text-xs font-semibold text-[#F5F2EB] focus:border-[var(--accent-lime)] focus:outline-none"
            >
              {Array.from({ length: maxSelectable }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "spot" : "spots"}
                </option>
              ))}
            </select>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[var(--text-on-dark-muted)]">
              Name on digital pass
            </span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={attendeeName}
              onChange={(e) => setAttendeeName(e.target.value)}
              placeholder="Your name on pass"
              className="block min-h-[36px] w-full rounded-lg border border-[var(--border-dark-strong)] bg-[#101317] px-3 text-xs text-[#F5F2EB] placeholder:text-[#7D8792] focus:border-[var(--accent-lime)] focus:outline-none"
            />
          </label>

          {hasProfileAvatar ? (
            <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] text-[#CBD3DA]">
              <input
                type="checkbox"
                checked={showAvatarOnTicket}
                onChange={(e) => setShowAvatarOnTicket(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[var(--accent-lime)]"
              />
              <UserCheck className="h-3.5 w-3.5 text-[var(--accent-lime)]" aria-hidden="true" />
              <span>Include my profile photo on pass</span>
            </label>
          ) : null}

          <div className="flex items-center justify-between border-t border-[var(--border-dark)] pt-2 text-[11px]">
            <span className="text-[var(--text-on-dark-muted)]">
              {unitPrice === 0 ? "Free entry" : "Verified Razorpay Sandbox checkout"}
            </span>
            <span className="font-mono-tech font-bold text-[#F5F2EB]">
              {unitPrice === 0 ? "₹0" : `₹${totalInr}`}
            </span>
          </div>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs text-red-200"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-coral)] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)] disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Issuing pass...
          </>
        ) : (
          <>
            <Ticket className="h-4 w-4" aria-hidden="true" />
            {!isAuthenticated
              ? requiresPaidCheckout
                ? `Sign in to pay ₹${totalInr}`
                : "Sign in to reserve spot"
              : requiresPaidCheckout
                ? `Proceed to Checkout · ₹${totalInr}`
                : availabilityMode === "request_only"
                  ? "Reserve & issue pass"
                  : "Book & get free pass"}
          </>
        )}
      </button>

      <p className="text-center text-[11px] text-[var(--text-on-dark-muted)]">
        {unitPrice === 0
          ? "Instant digital QR pass issued on confirmation."
          : "Tickets are issued only after server-verified Razorpay Sandbox payment."}
      </p>
    </form>
  );
}
