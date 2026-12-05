import { count, desc } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { Suspense } from "react";
import { getDb } from "@/db";
import { auditLogs, categories, cities, localities } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { requirePageRole } from "@/server/modules/auth/page-guard";

async function AdminContent() {
  const { user } = await requirePageRole(["admin"], "/admin");
  const db = await getDb();
  await ensureSeeded(db);

  const [[cityCount], [localityCount], [categoryCount], recentAudit] =
    await Promise.all([
      db.select({ value: count() }).from(cities),
      db.select({ value: count() }).from(localities),
      db.select({ value: count() }).from(categories),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          targetType: auditLogs.targetType,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(8),
    ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--accent-coral-soft)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-coral-ink)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Admin Moderation Foundation
        </span>
        <h1 className="mt-2 font-display text-2xl font-bold text-[var(--text-primary)]">
          Platform Overview · {user.displayName}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Server-verified admin access. Full moderation queues, organiser
          verification, and taxonomy controls complete in the admin sprint.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Configured Cities
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {cityCount?.value ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Vijayawada Localities
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {localityCount?.value ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Taxonomy Categories
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {categoryCount?.value ?? 0}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
          Recent Security &amp; Audit Log
        </h2>
        {recentAudit.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            No audit events recorded yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
            {recentAudit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <span className="font-medium text-[var(--text-primary)]">
                  {entry.action}
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  {entry.targetType} ·{" "}
                  {entry.createdAt.toISOString().slice(0, 19).replace("T", " ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <AdminContent />
    </Suspense>
  );
}
