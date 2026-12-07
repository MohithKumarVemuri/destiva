"use client";

import {
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { NotificationAudience } from "@/db/schema";

interface ClientNotification {
  id: string;
  audience: NotificationAudience;
  type: string;
  title: string;
  message: string;
  eventId: string | null;
  bookingId: string | null;
  eventTitle: string | null;
  bookingRef: string | null;
  ticketCount: number | null;
  statusLabel: string | null;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationCenterProps {
  audience: "all" | "attendee" | "organiser" | "venue";
  title: string;
  subtitle?: string;
  tone?: "light" | "dark";
  pollIntervalMs?: number;
}

export function NotificationCenter({
  audience,
  title,
  subtitle,
  tone = "light",
  pollIntervalMs = 15_000,
}: NotificationCenterProps) {
  const [items, setItems] = useState<ClientNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnreadOnly, setFilterUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(
          `/api/notifications?audience=${encodeURIComponent(audience)}&limit=30`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          throw new Error("Could not load notifications.");
        }
        const data = (await res.json()) as {
          notifications: ClientNotification[];
          unreadCount: number;
          organiserUnreadCount: number;
          attendeeUnreadCount: number;
          venueUnreadCount: number;
        };

        setItems(data.notifications);
        if (audience === "organiser") {
          setUnreadCount(data.organiserUnreadCount);
        } else if (audience === "attendee") {
          setUnreadCount(data.attendeeUnreadCount);
        } else if (audience === "venue") {
          setUnreadCount(data.venueUnreadCount);
        } else {
          setUnreadCount(data.unreadCount);
        }
        setError(null);
      } catch {
        setError("Could not refresh notifications right now.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [audience],
  );

  useEffect(() => {
    let active = true;
    async function loadSilently() {
      try {
        const res = await fetch(
          `/api/notifications?audience=${encodeURIComponent(audience)}&limit=30`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          notifications: ClientNotification[];
          unreadCount: number;
          organiserUnreadCount: number;
          attendeeUnreadCount: number;
          venueUnreadCount: number;
        };
        if (!active) return;
        setItems(data.notifications);
        if (audience === "organiser") {
          setUnreadCount(data.organiserUnreadCount);
        } else if (audience === "attendee") {
          setUnreadCount(data.attendeeUnreadCount);
        } else if (audience === "venue") {
          setUnreadCount(data.venueUnreadCount);
        } else {
          setUnreadCount(data.unreadCount);
        }
        setError(null);
      } catch {
        // Ignore silent polling errors
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSilently();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadSilently();
      }
    }, pollIntervalMs);

    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void loadSilently();
      }
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [audience, pollIntervalMs]);

  async function markOneRead(notificationId: string) {
    setItems((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n)),
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
    }).catch(() => undefined);
  }

  async function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        markAll: true,
        audience: audience === "all" ? undefined : audience,
      }),
    }).catch(() => undefined);
  }

  const visibleItems = filterUnreadOnly
    ? items.filter((i) => !i.isRead)
    : items;

  const isDark = tone === "dark";

  return (
    <section
      id="notifications"
      className={`rounded-2xl border p-5 sm:p-6 ${
        isDark
          ? "border-[var(--border-dark-strong)] bg-[#101317] text-[#F5F2EB]"
          : "border-[var(--border-subtle)] bg-[var(--surface-paper)] text-[var(--text-primary)]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-coral)] text-[#101317]">
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="font-heading text-base font-bold">{title}</h2>
            <span
              className={`font-mono-tech rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                unreadCount > 0
                  ? "bg-[var(--accent-lime)] text-[#101317]"
                  : isDark
                    ? "bg-[#202A32] text-[var(--text-on-dark-muted)]"
                    : "bg-[var(--bg-muted)] text-[var(--text-muted)]"
              }`}
            >
              {unreadCount} unread
            </span>
          </div>
          {subtitle ? (
            <p
              className={`mt-1 text-xs ${
                isDark
                  ? "text-[var(--text-on-dark-muted)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterUnreadOnly((v) => !v)}
            className={`inline-flex min-h-[36px] items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
              filterUnreadOnly
                ? "border-[var(--accent-coral)] bg-[var(--accent-coral)] text-[#101317]"
                : isDark
                  ? "border-[var(--border-dark-strong)] bg-[#202A32] text-[#F5F2EB]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
            }`}
          >
            {filterUnreadOnly ? "Showing unread" : "Unread only"}
          </button>

          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isDark
                  ? "border-[var(--border-dark-strong)] bg-[#202A32] text-[var(--accent-lime)] hover:border-[var(--accent-lime)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--brand-primary)] hover:border-[var(--surface-midnight)]"
              }`}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void fetchNotifications(false)}
            disabled={refreshing}
            aria-label="Refresh notifications"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border ${
              isDark
                ? "border-[var(--border-dark-strong)] bg-[#202A32] text-[#F5F2EB]"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
            }`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-3 text-xs text-[var(--status-danger-fg)]">{error}</p>
      ) : null}

      {loading ? (
        <div className="mt-4 space-y-2.5">
          <div className="h-16 animate-pulse rounded-xl bg-black/10" />
          <div className="h-16 animate-pulse rounded-xl bg-black/10" />
        </div>
      ) : visibleItems.length === 0 ? (
        <div
          className={`mt-4 rounded-xl border border-dashed p-6 text-center text-xs ${
            isDark
              ? "border-[var(--border-dark-strong)] text-[var(--text-on-dark-muted)]"
              : "border-[var(--border-subtle)] text-[var(--text-muted)]"
          }`}
        >
          {filterUnreadOnly
            ? "You are all caught up — zero unread notifications."
            : "No notifications yet. Confirmations, capacity milestones, cancellations, and event updates appear here automatically."}
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {visibleItems.map((item) => (
            <li
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center ${
                item.isRead
                  ? isDark
                    ? "border-[var(--border-dark)] bg-[#14191F]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65"
                  : isDark
                    ? "border-[var(--accent-lime)]/40 bg-[#18222B]"
                    : "border-[var(--accent-coral)]/45 bg-[#FFFDF9]"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.isRead ? (
                    <span
                      aria-label="Unread"
                      className="h-2 w-2 rounded-full bg-[var(--accent-coral)]"
                    />
                  ) : null}
                  {item.statusLabel ? (
                    <span
                      className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
                        isDark
                          ? "bg-[#202A32] text-[var(--accent-lime)]"
                          : "bg-[#101317] text-[#F5F2EB]"
                      }`}
                    >
                      {item.statusLabel}
                    </span>
                  ) : null}
                  {item.bookingRef ? (
                    <span className="font-mono-tech text-[11px] font-semibold opacity-80">
                      {item.bookingRef}
                    </span>
                  ) : null}
                  {item.ticketCount ? (
                    <span className="font-mono-tech text-[11px] opacity-75">
                      {item.ticketCount}{" "}
                      {item.ticketCount === 1 ? "ticket" : "tickets"}
                    </span>
                  ) : null}
                </div>

                <p className="text-sm font-bold">{item.title}</p>
                <p
                  className={`text-xs ${
                    isDark
                      ? "text-[var(--text-on-dark-muted)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {item.message}
                </p>

                <p
                  className={`font-mono-tech text-[10px] ${
                    isDark
                      ? "text-[var(--text-on-dark-muted)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date(item.createdAt))}{" "}
                  IST
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {item.actionUrl ? (
                  <Link
                    href={item.actionUrl}
                    onClick={() => {
                      if (!item.isRead) void markOneRead(item.id);
                    }}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      isDark
                        ? "bg-[var(--accent-coral)] text-[#101317] hover:bg-[var(--accent-coral-hover)]"
                        : "bg-[#101317] text-[#F5F2EB] hover:bg-[var(--accent-coral)] hover:text-[#101317]"
                    }`}
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}

                {!item.isRead ? (
                  <button
                    type="button"
                    onClick={() => void markOneRead(item.id)}
                    aria-label="Mark notification as read"
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                      isDark
                        ? "border-[var(--border-dark-strong)] text-[#CBD3DA] hover:text-[#F5F2EB]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Read
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
