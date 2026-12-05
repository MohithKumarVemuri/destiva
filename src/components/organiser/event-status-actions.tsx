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
  const [error, setError] = useState<string | null>(null);

  async function transition(
    nextStatus: "draft" | "pending_review" | "published" | "cancelled",
  ) {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const res = await fetch(`/api/organiser/events/${eventId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update status.");
        return;
      }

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
            className="rounded-md bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
          >
            Publish
          </button>
        ) : null}

        {currentStatus === "draft" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => transition("pending_review")}
            className="rounded-md border border-[var(--brand-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:opacity-90 disabled:opacity-50"
          >
            Submit review
          </button>
        ) : null}

        {currentStatus === "published" || currentStatus === "pending_review" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => transition("draft")}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            Unpublish
          </button>
        ) : null}

        {currentStatus === "published" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => transition("cancelled")}
            className="rounded-md border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90 disabled:opacity-50"
          >
            Cancel
          </button>
        ) : null}
      </div>
      {error ? (
        <span role="alert" className="text-[11px] text-[var(--status-danger-fg)]">
          {error}
        </span>
      ) : null}
    </div>
  );
}
