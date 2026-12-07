"use client";

import { CheckCircle2, Flag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface ReportListingButtonProps {
  targetType: "event" | "organizer" | "venue";
  targetId: string;
  returnPath: string;
  isAuthenticated: boolean;
}

export function ReportListingButton({
  targetType,
  targetId,
  returnPath,
  isAuthenticated,
}: ReportListingButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("inaccurate_details");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (submitted) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#153D32]">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Report logged for admin review
      </span>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      router.push(`/auth/login?next=${encodeURIComponent(returnPath)}`);
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          details: details.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        router.push(`/auth/login?next=${encodeURIComponent(returnPath)}`);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not submit report.");
        return;
      }
      setSubmitted(true);
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-2">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) {
              router.push(`/auth/login?next=${encodeURIComponent(returnPath)}`);
              return;
            }
            setOpen(true);
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <Flag className="h-3 w-3" aria-hidden="true" />
          Report inaccuracy or concern
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
        >
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="min-h-[34px] w-full rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 text-xs"
          >
            <option value="inaccurate_details">Inaccurate date, address, or details</option>
            <option value="pricing_or_capacity_mismatch">Pricing or capacity mismatch</option>
            <option value="safety_concern">Safety concern</option>
            <option value="unauthorised_host">Unauthorised host claim</option>
            <option value="other">Other issue</option>
          </select>
          <textarea
            rows={2}
            placeholder="Brief details for moderators (optional)"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-white p-2 text-xs"
          />
          {error ? (
            <p className="text-[var(--status-danger-fg)]">{error}</p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[#101317] px-3 py-1 font-semibold text-[#F5F2EB]"
            >
              {submitting ? "Sending..." : "Submit report"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1 font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
