"use client";

import { Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface CancelVenueReservationButtonProps {
  reservationId: string;
}

export function CancelVenueReservationButton({
  reservationId,
}: CancelVenueReservationButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/venue/reservations/${reservationId}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not cancel slot reservation.");
        return;
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={busy}
        onClick={handleCancel}
        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3.5 py-1 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90 disabled:opacity-50"
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        Cancel slot
      </button>
      {error ? (
        <p role="alert" className="text-[11px] text-[var(--status-danger-fg)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
