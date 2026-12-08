"use client";

import { CheckCircle2, ShieldAlert, UserCheck, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AppRole } from "@/db/schema";
import type { AdminUserSummaryDto } from "@/server/modules/admin/users";

const ALL_ROLES: readonly AppRole[] = [
  "attendee",
  "organiser",
  "venue_manager",
  "admin",
];

export function AdminUserManagement({
  users,
  currentAdminId,
}: {
  users: AdminUserSummaryDto[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function mutateUser(
    key: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) {
    if (busyKey) return;
    setBusyKey(key);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Unable to update user.");
        return;
      }
      setMessage(successMsg);
      router.refresh();
    } catch {
      setError("Network error while updating user.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
            User Management &amp; Role Permissions
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage account status and RBAC roles. Passwords, session tokens, and payment credentials are never exposed.
          </p>
        </div>
        <span className="font-mono-tech rounded-md bg-[var(--bg-muted)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
          {users.length} accounts
        </span>
      </div>

      {message ? (
        <div className="flex items-center gap-2 rounded-lg border border-[#153D32]/25 bg-[#E5EFE8] px-3.5 py-2.5 text-xs font-semibold text-[#153D32]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {message}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--status-danger-fg)]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-paper)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
            <tr>
              <th className="px-3.5 py-2.5">User</th>
              <th className="px-3.5 py-2.5">City</th>
              <th className="px-3.5 py-2.5">Status</th>
              <th className="px-3.5 py-2.5">Active Roles</th>
              <th className="px-3.5 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {users.map((u) => {
              const isSelf = u.id === currentAdminId;
              return (
                <tr key={u.id}>
                  <td className="px-3.5 py-3">
                    <p className="font-semibold text-[var(--text-primary)]">
                      {u.displayName} {isSelf ? "(You)" : ""}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {u.email}
                    </p>
                  </td>
                  <td className="px-3.5 py-3 text-[var(--text-secondary)]">
                    {u.cityName ?? "Vijayawada"}
                  </td>
                  <td className="px-3.5 py-3">
                    <span
                      className={`font-mono-tech rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        u.isActive
                          ? "bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                          : "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                      }`}
                    >
                      {u.isActive ? "Active" : "Suspended"}
                    </span>
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_ROLES.map((role) => {
                        const hasRole = u.roles.includes(role);
                        if (role === "attendee") {
                          return (
                            <span
                              key={role}
                              className="font-mono-tech rounded-md bg-[var(--bg-muted)] px-2 py-1 text-[10px] font-semibold text-[var(--text-secondary)]"
                            >
                              attendee
                            </span>
                          );
                        }
                        return (
                          <button
                            key={role}
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() =>
                              mutateUser(
                                `${u.id}:${role}`,
                                {
                                  userId: u.id,
                                  action: hasRole ? "revoke_role" : "grant_role",
                                  role,
                                },
                                `${hasRole ? "Revoked" : "Granted"} ${role} for ${u.displayName}.`,
                              )
                            }
                            className={`font-mono-tech inline-flex min-h-[28px] items-center rounded-md border px-2 text-[10px] font-semibold transition-colors ${
                              hasRole
                                ? "border-[#101317] bg-[#101317] text-[var(--accent-lime)] hover:opacity-85"
                                : "border-[var(--border-subtle)] bg-white text-[var(--text-muted)] hover:border-[var(--accent-coral)] hover:text-[var(--text-primary)]"
                            }`}
                            title={hasRole ? `Click to revoke ${role}` : `Click to grant ${role}`}
                          >
                            {hasRole ? `✓ ${role}` : `+ ${role}`}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-3.5 py-3 text-right">
                    <button
                      type="button"
                      disabled={Boolean(busyKey) || (isSelf && u.isActive)}
                      onClick={() =>
                        mutateUser(
                          `${u.id}:status`,
                          {
                            userId: u.id,
                            action: "set_active",
                            isActive: !u.isActive,
                          },
                          `${u.displayName} is now ${!u.isActive ? "active" : "suspended"}.`,
                        )
                      }
                      className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 text-[11px] font-semibold transition-colors disabled:opacity-45 ${
                        u.isActive
                          ? "border-[#ECC4B9] bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]"
                          : "border-[#153D32]/30 bg-[var(--status-success-bg)] text-[var(--status-success-fg)]"
                      }`}
                    >
                      {u.isActive ? (
                        <>
                          <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                          Suspend
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          Activate
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
