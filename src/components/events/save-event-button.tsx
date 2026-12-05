"use client";

import { Bookmark } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

interface SaveEventButtonProps {
  eventId: string;
  initialSaved: boolean;
  variant?: "icon" | "pill";
}

export function SaveEventButton({
  eventId,
  initialSaved,
  variant = "icon",
}: SaveEventButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [saved, setSaved] = useState(initialSaved);
  const [pending, setPending] = useState(false);

  async function handleToggle() {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch("/api/saved/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemType: "event", itemId: eventId }),
      });

      if (res.status === 401) {
        const qs = searchParams.toString();
        const returnTo = qs ? `${pathname}?${qs}` : pathname;
        router.push(`/auth/login?next=${encodeURIComponent(returnTo)}`);
        return;
      }

      if (!res.ok) {
        return;
      }

      const data = (await res.json()) as { saved: boolean };
      setSaved(data.saved);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={saved}
        className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
          saved
            ? "border-[var(--brand-primary)] bg-[var(--bg-secondary)] text-[var(--brand-primary)]"
            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
        }`}
      >
        <Bookmark
          className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
          aria-hidden="true"
        />
        <span>{saved ? "Saved" : "Save"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved experiences" : "Save experience"}
      title={saved ? "Saved" : "Save"}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-60 ${
        saved
          ? "border-[var(--brand-primary)] bg-[var(--bg-secondary)] text-[var(--brand-primary)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)]"
      }`}
    >
      <Bookmark
        className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
        aria-hidden="true"
      />
    </button>
  );
}
