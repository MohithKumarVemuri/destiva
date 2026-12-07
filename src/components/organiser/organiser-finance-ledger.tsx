import { IndianRupee, Receipt, RotateCcw, ShieldCheck } from "lucide-react";
import type { OrganizerFinancialLedgerDto } from "@/server/modules/payments/ledger";

export function OrganiserFinanceLedger({
  ledger,
}: {
  ledger: OrganizerFinancialLedgerDto;
}) {
  const { summary, transactions, refunds } = ledger;

  return (
    <section
      aria-label="Organiser financial ledger"
      className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <IndianRupee className="h-4 w-4 text-[var(--accent-coral)]" />
            Payments, Refunds &amp; Settlement Ledger
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Verified gateway captures only · Gross vs refunded vs net payable breakdown
          </p>
        </div>
        <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[#101317] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-lime)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Settled payouts: ₹{summary.settledPayoutsInr} (Sandbox)
        </span>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
        {summary.settlementNotice}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Gross Captured (Sandbox)
          </p>
          <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-[var(--text-primary)]">
            ₹{summary.grossCapturedInr}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            {summary.capturedCount} verified orders · {summary.failedCount} failed
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Refunds Completed
          </p>
          <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-[var(--status-danger-fg)]">
            ₹{summary.refundedCompletedInr}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Confirmed by gateway
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Refunds Processing
          </p>
          <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-[var(--status-warning-fg)]">
            ₹{summary.refundsProcessingInr}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Awaiting gateway webhook
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Net Payable Estimate
          </p>
          <p className="mt-1 font-display text-xl font-extrabold tabular-nums text-[#153D32]">
            ₹{summary.netPayableEstimateInr}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Before payout settlement
          </p>
        </div>
      </div>

      {transactions.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] uppercase tracking-[0.05em] text-[var(--text-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">Booking / Receipt</th>
                <th className="px-3.5 py-2.5">Experience &amp; Attendee</th>
                <th className="px-3.5 py-2.5">Gateway Order / Payment</th>
                <th className="px-3.5 py-2.5 text-right">Amount</th>
                <th className="px-3.5 py-2.5 text-right">Refunded</th>
                <th className="px-3.5 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="px-3.5 py-2.5">
                    <p className="font-mono-tech font-bold text-[var(--text-primary)]">
                      {t.bookingRef}
                    </p>
                    <p className="font-mono-tech inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                      <Receipt className="h-3 w-3" />
                      {t.receiptNumber}
                    </p>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <p className="font-semibold text-[var(--text-primary)]">
                      {t.eventTitle}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {t.attendeeName} · {t.quantity} pass(es)
                    </p>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                    <div>{t.gatewayOrderId}</div>
                    {t.gatewayPaymentId ? (
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {t.gatewayPaymentId}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tech font-semibold text-[var(--text-primary)]">
                    ₹{t.totalAmountInr}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono-tech text-[var(--status-danger-fg)]">
                    {t.refundedAmountInr > 0 ? `₹${t.refundedAmountInr}` : "—"}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        t.status === "captured"
                          ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                          : t.status === "failed" || t.status === "expired"
                            ? "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                            : "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]"
                      }`}
                    >
                      {t.status.replace(/_/g, " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">
          No paid online transactions recorded yet for your listings.
        </p>
      )}

      {refunds.length > 0 ? (
        <div className="space-y-2 pt-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
            <RotateCcw className="h-3.5 w-3.5" />
            Recent Refund Requests
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {refunds.slice(0, 6).map((rf) => (
              <div
                key={rf.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-mono-tech font-bold text-[var(--text-primary)]">
                    {rf.refundRef} · {rf.bookingRef}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {rf.eventTitle} · {rf.policyTier}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono-tech font-bold text-[var(--text-primary)]">
                    ₹{rf.amountInr}
                  </p>
                  <span className="font-mono-tech text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                    {rf.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
