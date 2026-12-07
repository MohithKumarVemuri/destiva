"use client";

import { BadgeCheck, CheckCircle2, Flag, ShieldAlert, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface AdminModerationProps {
  organizers: Array<{
    id: string;
    name: string;
    organizerType: string;
    verificationStatus: string;
    cityName: string | null;
    operatingArea: string | null;
    isDemoContent: boolean;
  }>;
  venues: Array<{
    id: string;
    name: string;
    address: string;
    verificationStatus: string;
    cityName: string;
    isDemoContent: boolean;
  }>;
  pendingEvents: Array<{
    id: string;
    title: string;
    slug: string;
    status: string;
    organizerName: string;
    categoryName: string;
    isDemoContent: boolean;
    qualityScorePercent?: number;
    qualityMissing?: string[];
    potentialDuplicate?: boolean;
    hasOpenReport?: boolean;
  }>;
  reports: Array<{
    id: string;
    targetType: string;
    targetId: string;
    reason: string;
    details: string | null;
    status: string;
  }>;
}

export function AdminModerationConsole({
  organizers,
  venues,
  pendingEvents,
  reports,
}: AdminModerationProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runAction(id: string, payload: Record<string, unknown>, msg: string) {
    if (busyId) return;
    setBusyId(id);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Moderation action failed.");
        return;
      }
      setMessage(msg);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {message ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#153D32]/25 bg-[#E5EFE8] px-4 py-3 text-xs font-semibold text-[#153D32]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {message}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-4 py-3 text-xs font-semibold text-[var(--status-danger-fg)]"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Organiser Verification Queue */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <BadgeCheck className="h-4 w-4 text-[#153D32]" />
            Organiser Verification ({organizers.length})
          </h2>
          <ul className="space-y-2.5 text-xs">
            {organizers.map((o) => (
              <li
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[var(--text-primary)]">
                    {o.name}{" "}
                    {o.isDemoContent ? (
                      <span className="font-mono-tech text-[10px] font-semibold text-[var(--accent-gold-ink)]">
                        [Sample]
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {o.organizerType} · {o.operatingArea ?? o.cityName ?? "Vijayawada"} ·{" "}
                    <strong>{o.verificationStatus.replace("_", " ")}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {o.verificationStatus !== "verified" ? (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() =>
                        void runAction(
                          o.id,
                          {
                            kind: "verify_entity",
                            entityType: "organizer",
                            entityId: o.id,
                            verificationStatus: "verified",
                          },
                          `Verified organiser "${o.name}".`,
                        )
                      }
                      className="rounded-full bg-[#153D32] px-3 py-1 font-semibold text-[#C9F36A]"
                    >
                      Verify
                    </button>
                  ) : null}
                  {o.verificationStatus !== "suspended" ? (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() =>
                        void runAction(
                          o.id,
                          {
                            kind: "verify_entity",
                            entityType: "organizer",
                            entityId: o.id,
                            verificationStatus: "suspended",
                          },
                          `Suspended organiser "${o.name}".`,
                        )
                      }
                      className="rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3 py-1 font-semibold text-[var(--status-danger-fg)]"
                    >
                      Suspend
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Venue Verification Queue */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <ShieldAlert className="h-4 w-4 text-[var(--accent-coral)]" />
            Venue Verification ({venues.length})
          </h2>
          <ul className="space-y-2.5 text-xs">
            {venues.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[var(--text-primary)]">
                    {v.name}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {v.cityName} · <strong>{v.verificationStatus.replace("_", " ")}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {v.verificationStatus !== "verified" ? (
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() =>
                        void runAction(
                          v.id,
                          {
                            kind: "verify_entity",
                            entityType: "venue",
                            entityId: v.id,
                            verificationStatus: "verified",
                          },
                          `Verified venue "${v.name}".`,
                        )
                      }
                      className="rounded-full bg-[#153D32] px-3 py-1 font-semibold text-[#C9F36A]"
                    >
                      Verify
                    </button>
                  ) : null}
                  {v.verificationStatus !== "suspended" ? (
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() =>
                        void runAction(
                          v.id,
                          {
                            kind: "verify_entity",
                            entityType: "venue",
                            entityId: v.id,
                            verificationStatus: "suspended",
                          },
                          `Suspended venue "${v.name}".`,
                        )
                      }
                      className="rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3 py-1 font-semibold text-[var(--status-danger-fg)]"
                    >
                      Suspend
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Event Moderation Review Queue */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
            Event Listing Review Queue ({pendingEvents.length})
          </h2>
          {pendingEvents.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No pending listings awaiting review.
            </p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {pendingEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-[var(--text-primary)]">
                        {ev.title}
                      </p>
                      {typeof ev.qualityScorePercent === "number" ? (
                        <span className="font-mono-tech rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          Quality {ev.qualityScorePercent}%
                        </span>
                      ) : null}
                      {ev.potentialDuplicate ? (
                        <span className="font-mono-tech rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Duplicate check
                        </span>
                      ) : null}
                      {ev.hasOpenReport ? (
                        <span className="font-mono-tech rounded-full bg-[var(--status-danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--status-danger-fg)]">
                          Reported
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {ev.organizerName} · {ev.categoryName} · {ev.status}
                    </p>
                    {ev.qualityMissing && ev.qualityMissing.length > 0 ? (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Missing: {ev.qualityMissing.join(", ")}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() =>
                        void runAction(
                          ev.id,
                          {
                            kind: "moderate_event",
                            eventId: ev.id,
                            decision: "approve",
                          },
                          `Approved listing "${ev.title}".`,
                        )
                      }
                      className="rounded-full bg-[#153D32] px-3 py-1 font-semibold text-[#C9F36A]"
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() =>
                        void runAction(
                          ev.id,
                          {
                            kind: "moderate_event",
                            eventId: ev.id,
                            decision: "reject",
                          },
                          `Rejected listing "${ev.title}".`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3 py-1 font-semibold text-[var(--status-danger-fg)]"
                    >
                      <XCircle className="h-3 w-3" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() =>
                        void runAction(
                          ev.id,
                          {
                            kind: "moderate_event",
                            eventId: ev.id,
                            decision: "suspend",
                          },
                          `Suspended listing "${ev.title}".`,
                        )
                      }
                      className="rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1 font-semibold text-[var(--status-danger-fg)]"
                    >
                      Suspend
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* User Trust & Safety Reports */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-5">
          <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[var(--text-primary)]">
            <Flag className="h-4 w-4 text-[var(--accent-coral)]" />
            Trust &amp; Safety Reports ({reports.length})
          </h2>
          {reports.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No community reports submitted yet.
            </p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {reports.map((rep) => (
                <li
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--text-primary)]">
                      {rep.targetType} · {rep.reason.replace(/_/g, " ")}
                    </p>
                    {rep.details ? (
                      <p className="text-[var(--text-secondary)]">{rep.details}</p>
                    ) : null}
                    <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                      Status: {rep.status}
                    </p>
                  </div>
                  {rep.status === "open" || rep.status === "under_review" ? (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() =>
                          void runAction(
                            rep.id,
                            {
                              kind: "resolve_report",
                              reportId: rep.id,
                              status: "resolved",
                            },
                            "Report marked resolved.",
                          )
                        }
                        className="rounded-full bg-[#101317] px-3 py-1 font-semibold text-[var(--accent-lime)]"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={() =>
                          void runAction(
                            rep.id,
                            {
                              kind: "resolve_report",
                              reportId: rep.id,
                              status: "dismissed",
                            },
                            "Report dismissed.",
                          )
                        }
                        className="rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1 font-semibold"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
