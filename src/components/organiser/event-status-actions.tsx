"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { EventStatus } from "@/db/schema";

interface EventStatusActionsProps {
  eventId: string;
  currentStatus: EventStatus;
  canPublishDirectly: boolean;
}

export function EventStatusActions({
  eventId,
  currentStatus,
  canPublishDirectly,
}: EventStatusActionsProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function transition(
    nextStatus: "draft" | "pending_review" | "published" | "cancelled",
    reason?: string,
  ) {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const res = await fetch(`/api/organiser/events/${eventId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          ...(reason?.trim() ? { cancellationReason: reason.trim() } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update status.");
        return;
      }

      setConfirmingCancel(false);
      setCancelReason("");
      router.refresh();
    } catch {
      setError("Network error while updating status.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {currentStatus !== "published" && canPublishDirectly ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => transition("published")}
            className="inline-flex min-h-[36px] items-center rounded-md bg-[var(--brand-primary)] px-3 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
          >
            Publish
          </button>
        ) : null}

        {currentStatus === "draft" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => transition("pending_review")}
            className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--brand-primary)] bg-[var(--bg-secondary)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:opacity-90 disabled:opacity-50"
          >
            Submit review
          </button>
        ) : null}

        {currentStatus === "published" || currentStatus === "pending_review" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => transition("draft")}
            className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            Unpublish
          </button>
        ) : null}

        {currentStatus === "published" && !confirmingCancel ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => setConfirmingCancel(true)}
            className="inline-flex min-h-[36px] items-center rounded-md border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90 disabled:opacity-50"
          >
            Cancel
          </button>
        ) : null}
      </div>

      {confirmingCancel ? (
        <div className="mt-1 flex w-full max-w-xs flex-col gap-2 rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-2.5 text-left">
          <p className="text-[11px] font-semibold text-[var(--status-danger-fg)]">
            Cancelling voids all passes and initiates full refunds for paid bookings.
          </p>
          <input
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason shown to attendees (optional)"
            aria-label="Cancellation reason"
            className="min-h-[34px] w-full rounded border border-[#ECC4B9] bg-white px-2 text-xs text-[var(--text-primary)]"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setConfirmingCancel(false);
                setCancelReason("");
              }}
              className="inline-flex min-h-[32px] items-center rounded border border-[var(--border-subtle)] bg-white px-2.5 text-[11px] font-semibold text-[var(--text-secondary)]"
            >
              Keep event
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => transition("cancelled", cancelReason)}
              className="inline-flex min-h-[32px] items-center rounded bg-[var(--status-danger-fg)] px-2.5 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              {pending ? "Cancelling..." : "Confirm cancel"}
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <span role="alert" className="text-[11px] text-[var(--status-danger-fg)]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
