"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface HeaderNotificationBellProps {
  isOrganiser: boolean;
}

let lastFetchedCount = 0;
let lastFetchedAt = 0;
let inFlightUnread: Promise<number | null> | null = null;

async function fetchUnreadCount(): Promise<number | null> {
  const now = Date.now();
  if (now - lastFetchedAt < 8_000) {
    return lastFetchedCount;
  }
  if (inFlightUnread) return inFlightUnread;
  inFlightUnread = fetch("/api/notifications?limit=5", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as { unreadCount?: number };
      if (typeof data.unreadCount === "number") {
        lastFetchedCount = data.unreadCount;
        lastFetchedAt = Date.now();
        return data.unreadCount;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inFlightUnread = null;
    });
  return inFlightUnread;
}

export function HeaderNotificationBell({
  isOrganiser,
}: HeaderNotificationBellProps) {
  const [unreadCount, setUnreadCount] = useState(lastFetchedCount);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const count = await fetchUnreadCount();
      if (mounted && typeof count === "number") {
        setUnreadCount(count);
      }
    }

    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, 15_000);

    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <Link
      href={isOrganiser ? "/organiser#notifications" : "/bookings#notifications"}
      aria-label={`Notifications (${unreadCount} unread)`}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-dark-strong)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] transition-colors hover:border-[var(--accent-lime)]"
    >
      <Bell className="h-4 w-4" aria-hidden="true" />
      {unreadCount > 0 ? (
        <span className="font-mono-tech absolute -top-1 -right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-[var(--accent-coral)] px-1 text-[10px] font-bold text-[#101317]">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      ) : null}
    </Link>
  );
}
