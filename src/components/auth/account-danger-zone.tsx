"use client";

import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AccountDangerZone({
  isDemoAccount,
}: {
  isDemoAccount: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDeactivate() {
    if (confirmText.trim().toUpperCase() !== "DEACTIVATE" || submitting) {
      return;
    }
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/profile/deactivate", {
        method: "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Could not deactivate account right now.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while deactivating account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <AlertTriangle className="h-4 w-4 text-[var(--status-danger-fg)]" />
            Privacy &amp; Account Deactivation
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Permanently deactivate access and anonymise personal profile details once upcoming bookings or host obligations are complete. Review our{" "}
            <Link
              href="/legal/privacy"
              className="font-semibold text-[var(--brand-primary)] underline underline-offset-4"
            >
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link
              href="/legal/terms"
              className="font-semibold text-[var(--brand-primary)] underline underline-offset-4"
            >
              Terms
            </Link>
            .
          </p>
        </div>

        {isDemoAccount ? (
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-1 text-xs font-medium text-[var(--text-muted)]">
            Disabled for sample account
          </span>
        ) : !confirmOpen ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--status-danger-fg)] hover:opacity-90"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Deactivate account
          </button>
        ) : null}
      </div>

      {confirmOpen && !isDemoAccount ? (
        <div className="mt-4 space-y-3 rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-4 text-xs text-[var(--status-danger-fg)]">
          <p className="font-semibold">
            Type DEACTIVATE to confirm account anonymisation and sign-out.
          </p>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Type DEACTIVATE"
            className="w-full max-w-xs rounded-lg border border-[#ECC4B9] bg-white px-3 py-2 font-mono-tech text-xs text-[#101317] focus:outline-none"
          />
          {error ? <p role="alert" className="font-semibold">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={
                submitting || confirmText.trim().toUpperCase() !== "DEACTIVATE"
              }
              onClick={handleDeactivate}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9F2D19] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              Confirm deactivation
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                setError(null);
              }}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
