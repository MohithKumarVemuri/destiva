"use client";

import { Loader2, RotateCcw, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface CancelBookingButtonProps {
  bookingId: string;
  bookingRef: string;
  isPaidOnline?: boolean;
  maxRefundableInr?: number | null;
  policyTierLabel?: string | null;
}

export function CancelBookingButton({
  bookingId,
  bookingRef,
  isPaidOnline = false,
  maxRefundableInr = null,
  policyTierLabel = null,
}: CancelBookingButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState("Plans changed");
  const [refundAmountInr, setRefundAmountInr] = useState<number>(
    maxRefundableInr ?? 0,
  );
  const [error, setError] = useState<string | null>(null);

  async function handleCancelOrRefund() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const endpoint = isPaidOnline
        ? "/api/refunds"
        : `/api/bookings/${bookingId}/cancel`;
      const payload = isPaidOnline
        ? {
            bookingId,
            amountInr:
              refundAmountInr > 0
                ? refundAmountInr
                : maxRefundableInr ?? undefined,
            reason: reason.trim() || "Cancelled by attendee",
          }
        : { reason: reason.trim() || "Cancelled by attendee" };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not process cancellation request.");
        return;
      }

      setConfirming(false);
      router.refresh();
    } catch {
      setError("Network error while processing request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-4 py-1.5 text-xs font-semibold text-[var(--status-danger-fg)] transition-opacity hover:opacity-90"
        >
          {isPaidOnline ? (
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {isPaidOnline && maxRefundableInr
            ? `Cancel & request refund (up to ₹${maxRefundableInr})`
            : "Cancel booking"}
        </button>
      ) : (
        <div className="space-y-2 rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-3 text-xs">
          <p className="font-semibold text-[var(--status-danger-fg)]">
            {isPaidOnline
              ? `Cancel ${bookingRef}, void passes, and queue ₹${refundAmountInr || maxRefundableInr} refund (${policyTierLabel ?? "policy"})?`
              : `Cancel ${bookingRef} and void QR passes?`}
          </p>

          {isPaidOnline && maxRefundableInr && maxRefundableInr > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
                Refund (₹):
                <input
                  type="number"
                  min={1}
                  max={maxRefundableInr}
                  value={refundAmountInr}
                  onChange={(e) => setRefundAmountInr(Number(e.target.value))}
                  className="w-24 rounded-lg border border-[#ECC4B9] bg-white px-2 py-1 text-xs font-semibold"
                />
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason"
                className="min-w-[160px] flex-1 rounded-lg border border-[#ECC4B9] bg-white px-2 py-1 text-xs"
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleCancelOrRefund}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--status-danger-fg)] px-3.5 py-1.5 font-semibold text-white disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Processing...
                </>
              ) : isPaidOnline ? (
                "Confirm cancel & refund"
              ) : (
                "Confirm cancel"
              )}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirming(false)}
              className="rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 font-medium text-[var(--text-primary)]"
            >
              Keep pass
            </button>
          </div>
        </div>
      )}

      {error ? (
        <p role="alert" className="text-xs text-[var(--status-danger-fg)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
