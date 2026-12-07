"use client";

import { CheckCircle2, Loader2, ShieldAlert, Webhook, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AdminFinancialOverviewDto } from "@/server/modules/payments/ledger";

export function AdminFinanceConsole({
  finance,
}: {
  finance: AdminFinancialOverviewDto;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSettleRefund(
    refundId: string,
    outcome: "completed" | "failed",
  ) {
    if (busyId) return;
    setBusyId(refundId);
    setError(null);

    try {
      const res = await fetch(`/api/refunds/${refundId}/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcome,
          failureReason:
            outcome === "failed"
              ? "Admin simulated sandbox gateway refund failure"
              : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to update refund outcome.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while settling sandbox refund.");
    } finally {
      setBusyId(null);
    }
  }

  const { totals, recentTransactions, refundQueue, recentWebhooks } = finance;

  return (
    <section
      aria-label="Platform Financial Monitoring"
      className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
            Financial Transactions, Refunds &amp; Reconciliation Monitor
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Razorpay Sandbox verification, processing refunds, webhook integrity, and gateway reconciliation checks.
          </p>
        </div>

        <span
          className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase ${
            totals.reconciliationMatched
              ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
              : "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
          }`}
        >
          {totals.reconciliationMatched ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <ShieldAlert className="h-3.5 w-3.5" />
          )}
          Reconciliation: {totals.reconciliationMatched ? "Matched" : "Mismatch Detected"}
        </span>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-fg)]">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Gross Captured
          </p>
          <p className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
            ₹{totals.grossCapturedInr}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {totals.capturedCount} verified
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Refunded
          </p>
          <p className="mt-1 font-display text-xl font-bold text-[var(--status-danger-fg)]">
            ₹{totals.refundedCompletedInr}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            ₹{totals.refundsProcessingInr} processing
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Net Captured
          </p>
          <p className="mt-1 font-display text-xl font-bold text-[#153D32]">
            ₹{totals.netCapturedInr}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Sandbox ledger balance
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Failures / Pending
          </p>
          <p className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
            {totals.failedCount} / {totals.pendingPaymentCount}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Failed vs awaiting payment
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-4">
          <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
            Webhooks
          </p>
          <p className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
            {totals.webhookProcessedCount}
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {totals.webhookRejectedCount} signature rejected
          </p>
        </div>
      </div>

      {/* Refund Queue */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          Refund Processing &amp; Confirmation Queue ({refundQueue.length})
        </h3>
        {refundQueue.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No refunds requested yet.
          </p>
        ) : (
          <div className="space-y-2">
            {refundQueue.map((rf) => (
              <div
                key={rf.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-3.5 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-mono-tech font-bold text-[var(--text-primary)]">
                    {rf.refundRef} · {rf.bookingRef} · ₹{rf.amountInr} ({rf.status})
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {rf.eventTitle} · Policy: {rf.policyTier} · {rf.reason}
                  </p>
                </div>

                {rf.status === "processing" || rf.status === "requested" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === rf.id}
                      onClick={() => handleSettleRefund(rf.id, "completed")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#153D32] px-3 py-1 font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {busyId === rf.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      Confirm Gateway Refund
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rf.id}
                      onClick={() => handleSettleRefund(rf.id, "failed")}
                      className="inline-flex items-center gap-1 rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3 py-1 font-semibold text-[var(--status-danger-fg)] disabled:opacity-50"
                    >
                      <XCircle className="h-3 w-3" />
                      Mark Failed
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Payment Transactions */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          Recent Payment Orders ({recentTransactions.length})
        </h3>
        {recentTransactions.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No gateway transactions yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2">Booking</th>
                  <th className="px-3 py-2">Order / Payment</th>
                  <th className="px-3 py-2">Event / Host</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {recentTransactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-3 py-2 font-mono-tech font-bold">
                      {t.bookingRef}
                    </td>
                    <td className="px-3 py-2 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                      <div>{t.gatewayOrderId}</div>
                      {t.gatewayPaymentId ? <div>{t.gatewayPaymentId}</div> : null}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-semibold">{t.eventTitle}</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {t.organizerName} · {t.attendeeEmail}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono-tech font-semibold">
                      ₹{t.totalAmountInr}
                    </td>
                    <td className="px-3 py-2 font-mono-tech text-[11px] uppercase">
                      {t.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Webhook Integrity Log */}
      <div className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          <Webhook className="h-3.5 w-3.5" />
          Webhook Security &amp; Idempotency Log ({recentWebhooks.length})
        </h3>
        {recentWebhooks.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            No Razorpay webhooks delivered yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] px-3.5">
            {recentWebhooks.map((w) => (
              <li
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div>
                  <span className="font-mono-tech font-bold text-[var(--text-primary)]">
                    {w.eventType}
                  </span>{" "}
                  <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                    ({w.gatewayEventId})
                  </span>
                </div>
                <span
                  className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    w.processingStatus === "processed"
                      ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                      : "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                  }`}
                >
                  {w.processingStatus}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
