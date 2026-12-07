"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Smartphone,
  Ticket,
  UserCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { CheckoutPricingBreakdown } from "@/server/modules/payments/gateway";
import type { CancellationPolicySummary } from "@/server/modules/payments/service";

interface CheckoutFlowClientProps {
  event: {
    id: string;
    slug: string;
    title: string;
    summary: string;
    scheduleLabel: string;
    venueName: string;
    address: string;
    posterUrl: string | null;
    organizerName: string;
    priceMode: "free" | "paid" | "enquiry";
    unitPriceInr: number;
    remainingSpots: number | null;
    capacityReliable: boolean;
  };
  gatewayMode: "sandbox" | "razorpay_test";
  initialQuantity: number;
  defaultAttendeeName: string;
  hasProfileAvatar: boolean;
  platformFeeBps: number;
  taxOnFeeBps: number;
  cancellationPolicy: CancellationPolicySummary;
  existingBooking: {
    id: string;
    bookingRef: string;
    status: string;
    paymentStatus: string;
    quantity: number;
    gatewayOrderId: string | null;
  } | null;
}

interface PendingOrderState {
  bookingId: string;
  bookingRef: string;
  receiptNumber: string;
  gatewayOrderId: string;
  mode: "sandbox" | "razorpay_test";
  keyId: string;
  amountPaise: number;
  expiresAt: string;
  breakdown: CheckoutPricingBreakdown;
}

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutInstance {
  on(
    event: "payment.failed",
    handler: (res: { error?: { description?: string } }) => void,
  ): void;
  open(): void;
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const w = window as unknown as { Razorpay?: unknown };
  if (w.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutFlowClient({
  event,
  gatewayMode,
  initialQuantity,
  defaultAttendeeName,
  hasProfileAvatar,
  platformFeeBps,
  taxOnFeeBps,
  cancellationPolicy,
  existingBooking,
}: CheckoutFlowClientProps) {
  const router = useRouter();
  const maxSelectable =
    event.capacityReliable && event.remainingSpots !== null
      ? Math.max(1, Math.min(4, event.remainingSpots))
      : 4;

  const [quantity, setQuantity] = useState(
    Math.min(maxSelectable, Math.max(1, initialQuantity)),
  );
  const [attendeeName, setAttendeeName] = useState(defaultAttendeeName);
  const [showAvatarOnTicket, setShowAvatarOnTicket] = useState(false);
  const [attendeeNote, setAttendeeNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedBanner, setFailedBanner] = useState<string | null>(null);
  const [methodHint, setMethodHint] = useState<"upi" | "card" | "netbanking">("upi");
  const [pendingOrder, setPendingOrder] = useState<PendingOrderState | null>(null);

  const isFree = event.priceMode === "free" || event.unitPriceInr === 0;
  const basePreview = isFree ? 0 : event.unitPriceInr * quantity;
  const feePreview =
    basePreview > 0 && platformFeeBps > 0
      ? Math.round((basePreview * platformFeeBps) / 10_000)
      : 0;
  const taxPreview =
    feePreview > 0 && taxOnFeeBps > 0
      ? Math.round((feePreview * taxOnFeeBps) / 10_000)
      : 0;
  const totalPreview = basePreview + feePreview + taxPreview;

  if (existingBooking?.status === "confirmed") {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-[#C9F36A]/35 bg-[#153D32]/65 p-6 text-[#F5F2EB]">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 text-[var(--accent-lime)]" />
          <div className="space-y-2">
            <h2 className="font-display text-xl font-bold">
              You already have a confirmed booking ({existingBooking.bookingRef})
            </h2>
            <p className="text-sm text-[#CBD3DA]">
              Your passes are active and ready in your wallet. Duplicate checkout orders are blocked.
            </p>
            <Link
              href={`/bookings/${existingBooking.id}`}
              className="mt-2 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--accent-lime)] px-5 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-white"
            >
              <Ticket className="h-4 w-4" />
              View Signature Pass &amp; Receipt
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleInitiateCheckout(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setFailedBanner(null);

    try {
      const res = await fetch("/api/checkout/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          quantity,
          attendeeName: attendeeName.trim() || undefined,
          showAvatarOnTicket,
          attendeeNote: attendeeNote.trim() || undefined,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        checkout?: {
          flow: "free_confirmed" | "requires_payment";
          bookingId: string;
          bookingRef: string;
          receiptNumber: string;
          breakdown: CheckoutPricingBreakdown;
          paymentOrder: {
            gatewayOrderId: string;
            mode: "sandbox" | "razorpay_test";
            keyId: string;
            amountPaise: number;
            expiresAt: string;
          } | null;
        };
        error?: string;
      };

      if (!res.ok || !data.checkout) {
        setError(data.error || "Unable to initiate checkout.");
        return;
      }

      if (data.checkout.flow === "free_confirmed") {
        router.push(`/bookings/${data.checkout.bookingId}`);
        router.refresh();
        return;
      }

      if (data.checkout.paymentOrder) {
        setPendingOrder({
          bookingId: data.checkout.bookingId,
          bookingRef: data.checkout.bookingRef,
          receiptNumber: data.checkout.receiptNumber,
          gatewayOrderId: data.checkout.paymentOrder.gatewayOrderId,
          mode: data.checkout.paymentOrder.mode,
          keyId: data.checkout.paymentOrder.keyId,
          amountPaise: data.checkout.paymentOrder.amountPaise,
          expiresAt: data.checkout.paymentOrder.expiresAt,
          breakdown: data.checkout.breakdown,
        });
      }
    } catch {
      setError("Network error while creating checkout order.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRazorpayTestCheckout() {
    if (!pendingOrder || simulating) return;
    setSimulating(true);
    setError(null);

    const loaded = await loadRazorpayCheckoutScript();
    const w = window as unknown as {
      Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckoutInstance;
    };

    if (!loaded || !w.Razorpay) {
      setSimulating(false);
      setError("Could not load Razorpay Checkout script. Check browser connectivity and try again.");
      return;
    }

    const rzp = new w.Razorpay({
      key: pendingOrder.keyId,
      amount: pendingOrder.amountPaise,
      currency: "INR",
      name: "DESTIVA",
      description: `${event.title} · ${pendingOrder.bookingRef}`,
      order_id: pendingOrder.gatewayOrderId,
      prefill: {
        name: attendeeName.trim() || defaultAttendeeName,
      },
      theme: {
        color: "#E66B45",
      },
      handler: async (rzpResponse: RazorpaySuccessResponse) => {
        try {
          const verifyRes = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingId: pendingOrder.bookingId,
              gatewayOrderId: rzpResponse.razorpay_order_id,
              gatewayPaymentId: rzpResponse.razorpay_payment_id,
              signature: rzpResponse.razorpay_signature,
              methodHint: "razorpay_test",
            }),
          });
          const verifyData = (await verifyRes.json().catch(() => ({}))) as {
            error?: string;
            verification?: { bookingId: string };
          };
          if (!verifyRes.ok || !verifyData.verification) {
            setError(
              verifyData.error ||
                "Server-side payment signature verification failed.",
            );
            setSimulating(false);
            return;
          }
          router.push(`/bookings/${verifyData.verification.bookingId}`);
          router.refresh();
        } catch {
          setError("Network error while verifying Razorpay payment signature.");
          setSimulating(false);
        }
      },
      modal: {
        ondismiss: async () => {
          await fetch("/api/checkout/fail", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingId: pendingOrder.bookingId,
              gatewayOrderId: pendingOrder.gatewayOrderId,
              abandoned: true,
              reason: "Attendee dismissed Razorpay Checkout modal.",
            }),
          }).catch(() => {});
          setPendingOrder(null);
          setFailedBanner(
            "Checkout dismissed before completion. Held spots were released and no tickets were issued.",
          );
          setSimulating(false);
          router.refresh();
        },
      },
    });

    rzp.on("payment.failed", async (failEv) => {
      const failReason =
        failEv.error?.description || "Payment authorization failed in Razorpay Test Mode.";
      await fetch("/api/checkout/fail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: pendingOrder.bookingId,
          gatewayOrderId: pendingOrder.gatewayOrderId,
          abandoned: false,
          reason: failReason,
        }),
      }).catch(() => {});
      setPendingOrder(null);
      setFailedBanner(failReason);
      setSimulating(false);
      router.refresh();
    });

    rzp.open();
  }

  async function handleSandboxAction(scenario: "success" | "failure" | "abandon") {
    if (!pendingOrder || simulating) return;
    setSimulating(true);
    setError(null);

    try {
      const res = await fetch("/api/checkout/sandbox-authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: pendingOrder.bookingId,
          scenario,
          methodHint,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        outcome?: "captured" | "failed" | "abandoned";
        verification?: { bookingId: string };
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Sandbox gateway action failed.");
        return;
      }

      if (data.outcome === "captured" && data.verification) {
        router.push(`/bookings/${data.verification.bookingId}`);
        router.refresh();
        return;
      }

      setPendingOrder(null);
      setFailedBanner(
        data.outcome === "abandoned"
          ? "Checkout cancelled before payment. Held seats were released — no tickets were issued."
          : "Payment authorization declined in sandbox. No tickets were issued and seats were released. You may retry below.",
      );
      router.refresh();
    } catch {
      setError("Network error communicating with sandbox gateway.");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/events/${event.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to experience
        </Link>
        <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-primary)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#153D32]" aria-hidden="true" />
          Razorpay {gatewayMode === "razorpay_test" ? "Test API" : "Sandbox Mode"} · Zero Live Charges
        </span>
      </div>

      {failedBanner ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-4 text-xs text-[var(--status-danger-fg)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">Payment Not Completed — Tickets Not Issued</p>
            <p className="mt-0.5">{failedBanner}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Experience Details, Pass Customisation, Policy */}
        <div className="space-y-5 lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-[var(--border-dark)] bg-[#101317] p-5 text-[#F5F2EB]">
            <div className="flex flex-col gap-4 sm:flex-row">
              {event.posterUrl ? (
                <div className="h-24 w-full shrink-0 overflow-hidden rounded-xl border border-[var(--border-dark)] sm:w-32">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={event.posterUrl}
                    alt={event.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}
              <div className="space-y-1.5">
                <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-lime)]">
                  Hosted by {event.organizerName}
                </p>
                <h1 className="font-display text-xl font-bold leading-snug">
                  {event.title}
                </h1>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#CBD3DA]">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                    {event.scheduleLabel}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent-lime)]" />
                    {event.venueName}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <form
            id="checkout-form"
            onSubmit={handleInitiateCheckout}
            className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5"
          >
            <h2 className="font-heading text-sm font-bold text-[var(--text-primary)]">
              Attendee &amp; Pass Details
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Quantity
                </span>
                <select
                  value={quantity}
                  disabled={Boolean(pendingOrder)}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-white px-3 font-semibold text-[var(--text-primary)] disabled:opacity-60"
                >
                  {Array.from({ length: maxSelectable }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "Pass" : "Passes"}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Name printed on Signature Pass
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  disabled={Boolean(pendingOrder)}
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  className="block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-white px-3 text-[var(--text-primary)] disabled:opacity-60"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">
                Optional host note
              </span>
              <input
                type="text"
                maxLength={200}
                disabled={Boolean(pendingOrder)}
                value={attendeeNote}
                onChange={(e) => setAttendeeNote(e.target.value)}
                placeholder="Any accessibility or arrival note for the organiser"
                className="block min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-white px-3 text-[var(--text-primary)] disabled:opacity-60"
              />
            </label>

            {hasProfileAvatar ? (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  disabled={Boolean(pendingOrder)}
                  checked={showAvatarOnTicket}
                  onChange={(e) => setShowAvatarOnTicket(e.target.checked)}
                  className="h-4 w-4 accent-[#101317]"
                />
                <UserCheck className="h-3.5 w-3.5 text-[#153D32]" />
                <span>Include my profile photo on digital QR passes</span>
              </label>
            ) : null}
          </form>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-xs">
            <h2 className="font-heading text-sm font-bold text-[var(--text-primary)]">
              Cancellation &amp; Refund Policy
            </h2>
            <p className="mt-1 font-medium text-[var(--text-secondary)]">
              {cancellationPolicy.headline}
            </p>
            <ul className="mt-3 space-y-2">
              {cancellationPolicy.rules.map((r) => (
                <li
                  key={r.window}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-3 py-2"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {r.window}
                    </p>
                    <p className="text-[var(--text-secondary)]">{r.detail}</p>
                  </div>
                  <span className="font-mono-tech shrink-0 rounded-full bg-[#101317] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent-lime)]">
                    {r.refundPercent}%
                  </span>
                </li>
              ))}
            </ul>
            {cancellationPolicy.customOrganizerNote ? (
              <p className="mt-2.5 text-[11px] text-[var(--text-muted)]">
                Organiser note: {cancellationPolicy.customOrganizerNote}
              </p>
            ) : null}
          </div>
        </div>

        {/* Right: Order Breakdown & Payment Action */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB]">
            <h2 className="font-heading text-base font-bold">
              Order &amp; Payment Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-on-dark-muted)]">
              Server-verified INR pricing · Fees configured explicitly
            </p>

            <dl className="mt-4 space-y-2.5 border-y border-[var(--border-dark)] py-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#CBD3DA]">
                  {quantity} × {isFree ? "Free Entry Pass" : `₹${event.unitPriceInr} Pass`}
                </dt>
                <dd className="font-mono-tech font-semibold">₹{basePreview}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-on-dark-muted)]">
                  Platform fee ({platformFeeBps > 0 ? `${(platformFeeBps / 100).toFixed(2)}%` : "₹0 configured"})
                </dt>
                <dd className="font-mono-tech">₹{feePreview}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-on-dark-muted)]">Taxes on fee</dt>
                <dd className="font-mono-tech">₹{taxPreview}</dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#CBD3DA]">
                Total Payable
              </span>
              <span className="font-display text-2xl font-extrabold text-[var(--accent-lime)] tabular-nums">
                ₹{totalPreview}
              </span>
            </div>

            {error ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs text-red-200"
              >
                {error}
              </p>
            ) : null}

            {!pendingOrder ? (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-coral)] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Securing spot...
                  </>
                ) : isFree ? (
                  <>
                    <Ticket className="h-4 w-4" />
                    Confirm Free Pass
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4" />
                    Continue to Razorpay Sandbox · ₹{totalPreview}
                  </>
                )}
              </button>
            ) : (
              <div className="mt-5 space-y-4 rounded-xl border border-[var(--accent-lime)]/35 bg-[#1B222A] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tech font-bold text-[var(--accent-lime)]">
                    Order: {pendingOrder.gatewayOrderId}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#CBD3DA]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                    Hold active (15 min)
                  </span>
                </div>

                <p className="text-[11px] text-[#CBD3DA]">
                  Seats reserved in <code className="text-[var(--accent-lime)]">awaiting_payment</code>. Tickets are issued strictly after HMAC-SHA256 gateway verification.
                </p>

                {pendingOrder.mode === "razorpay_test" ? (
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      disabled={simulating}
                      onClick={handleRazorpayTestCheckout}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-white disabled:opacity-60"
                    >
                      {simulating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4" />
                      )}
                      Pay with Razorpay Test Checkout · ₹{pendingOrder.breakdown.totalAmountInr}
                    </button>
                    <p className="text-[11px] text-[#9BA6B0]">
                      Opens Razorpay&apos;s official Test Mode widget (no real money charged). Passes unlock only after server-side signature verification.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold text-[#F5F2EB]">
                        Sandbox Payment Method
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: "upi" as const, label: "UPI", Icon: Smartphone },
                          { id: "card" as const, label: "Card", Icon: CreditCard },
                          { id: "netbanking" as const, label: "Netbank", Icon: ShieldCheck },
                        ].map(({ id, label, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setMethodHint(id)}
                            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold ${
                              methodHint === id
                                ? "border-[var(--accent-lime)] bg-[var(--accent-lime)]/15 text-[var(--accent-lime)]"
                                : "border-[var(--border-dark)] bg-[#101317] text-[#CBD3DA]"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={simulating}
                        onClick={() => handleSandboxAction("success")}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] hover:bg-white disabled:opacity-60"
                      >
                        {simulating ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Simulate Verified Payment · ₹{pendingOrder.breakdown.totalAmountInr}
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={() => handleSandboxAction("failure")}
                          className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-full border border-red-400/40 bg-red-500/15 px-3 text-[11px] font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Simulate Failure
                        </button>
                        <button
                          type="button"
                          disabled={simulating}
                          onClick={() => handleSandboxAction("abandon")}
                          className="inline-flex min-h-[36px] items-center justify-center rounded-full border border-[var(--border-dark)] bg-[#101317] px-3 text-[11px] font-semibold text-[#CBD3DA] hover:text-white disabled:opacity-60"
                        >
                          Cancel Hold
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
