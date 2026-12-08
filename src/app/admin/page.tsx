import { count } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { AdminFinanceConsole } from "@/components/admin/admin-finance-console";
import { AdminGrowthAnalytics } from "@/components/admin/admin-growth-analytics";
import { AdminModerationConsole } from "@/components/admin/admin-moderation-console";
import { AdminPlatformSettings } from "@/components/admin/admin-platform-settings";
import { AdminUserManagement } from "@/components/admin/admin-user-management";
import { AdminWorkspaceTabs } from "@/components/admin/admin-workspace-tabs";
import { getDb } from "@/db";
import { categories, cities, localities } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { listAdminUsers } from "@/server/modules/admin/users";
import { requirePageRole } from "@/server/modules/auth/page-guard";
import { getGrowthAnalyticsDashboard } from "@/server/modules/growth/analytics";
import { listAdminModerationWorkspace } from "@/server/modules/moderation/service";
import { getAdminFinancialOverview } from "@/server/modules/payments/ledger";
import {
  getActiveCategoryTree,
  getCitiesWithLocalities,
} from "@/server/modules/taxonomy/service";

async function AdminContent() {
  await connection();
  const { user } = await requirePageRole(["admin"], "/admin");
  const db = await getDb();
  await ensureSeeded(db);

  const [
    [cityCount],
    [localityCount],
    [categoryCount],
    workspace,
    financeOverview,
    growthAnalytics,
    adminUsers,
    categoryTree,
    citiesWithLocalities,
  ] = await Promise.all([
    db.select({ value: count() }).from(cities),
    db.select({ value: count() }).from(localities),
    db.select({ value: count() }).from(categories),
    listAdminModerationWorkspace(db),
    getAdminFinancialOverview(db),
    getGrowthAnalyticsDashboard(db),
    listAdminUsers(db),
    getActiveCategoryTree(db),
    getCitiesWithLocalities(db, true),
  ]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-6 text-[#F5F2EB]">
        <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-coral)]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-coral)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Trust, Verification &amp; Moderation Console
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold">
          Platform Moderation · {user.displayName}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-on-dark-muted)]">
          Server-verified admin workspace for verifying organisers &amp; venues,
          reviewing pending event submissions, and resolving safety reports.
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
            Configured Localities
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

      <AdminWorkspaceTabs
        analyticsSection={<AdminGrowthAnalytics analytics={growthAnalytics} />}
        usersSection={
          <AdminUserManagement
            users={adminUsers}
            currentAdminId={user.userId}
          />
        }
        moderationSection={
          <AdminModerationConsole
            organizers={workspace.organizers}
            venues={workspace.venues}
            pendingEvents={workspace.pendingEvents}
            reports={workspace.reports}
          />
        }
        financeSection={<AdminFinanceConsole finance={financeOverview} />}
        settingsAndAuditSection={
          <div className="space-y-6">
            <AdminPlatformSettings
              categories={categoryTree}
              cities={citiesWithLocalities}
            />
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
              <h2 className="font-heading text-base font-bold text-[var(--text-primary)]">
                Recent Security &amp; Audit Log
              </h2>
              {workspace.recentAudit.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  No audit events recorded yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
                  {workspace.recentAudit.map((entry) => (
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
        }
      />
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
