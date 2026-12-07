"use client";

import { Bookmark } from "lucide-react";
import { motion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

interface SaveEventButtonProps {
  eventId: string;
  initialSaved: boolean;
  variant?: "icon" | "pill";
  tone?: "light" | "dark";
}

export function SaveEventButton({
  eventId,
  initialSaved,
  variant = "icon",
  tone = "light",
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
      <motion.button
        type="button"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={saved}
        whileTap={{ scale: 0.95 }}
        className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
          saved
            ? "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral-ink)]"
            : tone === "dark"
              ? "border-[var(--border-dark-strong)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] hover:border-[var(--accent-lime)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
        }`}
      >
        <motion.span
          animate={saved ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={{ duration: 0.25 }}
          className="inline-flex"
        >
          <Bookmark
            className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
            aria-hidden="true"
          />
        </motion.span>
        <span>{saved ? "Saved" : "Save"}</span>
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={handleToggle}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved experiences" : "Save experience"}
      title={saved ? "Saved" : "Save"}
      whileTap={{ scale: 0.88 }}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border backdrop-blur-md transition-colors disabled:opacity-60 ${
        saved
          ? "border-[var(--accent-coral)] bg-[var(--accent-coral)] text-[var(--surface-midnight)]"
          : tone === "dark"
            ? "border-[var(--border-dark-strong)] bg-[#101317]/80 text-[#F5F2EB] hover:border-[var(--accent-lime)]"
            : "border-[var(--border-subtle)] bg-white/90 text-[var(--text-primary)] hover:border-[var(--surface-midnight)]"
      }`}
    >
      <motion.span
        animate={saved ? { scale: [1, 1.28, 1] } : { scale: 1 }}
        transition={{ duration: 0.25 }}
        className="inline-flex"
      >
        <Bookmark
          className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
          aria-hidden="true"
        />
      </motion.span>
    </motion.button>
  );
}
