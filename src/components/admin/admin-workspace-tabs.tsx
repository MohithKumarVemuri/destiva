"use client";

import { useState, type ReactNode } from "react";

export type AdminSectionKey =
  | "analytics"
  | "users"
  | "moderation"
  | "finance"
  | "settings_audit";

const ADMIN_TABS: ReadonlyArray<{ key: AdminSectionKey; label: string }> = [
  { key: "analytics", label: "Analytics & Funnel" },
  { key: "users", label: "User Management" },
  { key: "moderation", label: "Hosts, Listings & Reports" },
  { key: "finance", label: "Bookings & Transactions" },
  { key: "settings_audit", label: "Settings & Audit Logs" },
];

export function AdminWorkspaceTabs({
  analyticsSection,
  usersSection,
  moderationSection,
  financeSection,
  settingsAndAuditSection,
}: {
  analyticsSection: ReactNode;
  usersSection: ReactNode;
  moderationSection: ReactNode;
  financeSection: ReactNode;
  settingsAndAuditSection: ReactNode;
}) {
  const [active, setActive] = useState<AdminSectionKey>("analytics");

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Admin Console Sections"
        className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)] p-2"
      >
        {ADMIN_TABS.map((tab) => {
          const isCurrent = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => setActive(tab.key)}
              className={`inline-flex min-h-[38px] items-center rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                isCurrent
                  ? "bg-[#101317] text-[var(--accent-lime)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {active === "analytics" ? analyticsSection : null}
      {active === "users" ? usersSection : null}
      {active === "moderation" ? moderationSection : null}
      {active === "finance" ? financeSection : null}
      {active === "settings_audit" ? settingsAndAuditSection : null}
    </div>
  );
}
