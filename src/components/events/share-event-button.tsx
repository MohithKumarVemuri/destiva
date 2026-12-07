"use client";

import { Check, Share2 } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

interface ShareEventButtonProps {
  eventId?: string;
  title: string;
  summary: string;
  tone?: "light" | "dark";
}

export function ShareEventButton({
  eventId,
  title,
  summary,
  tone = "light",
}: ShareEventButtonProps) {
  const [copied, setCopied] = useState(false);

  function recordShare(channel: "native_share" | "clipboard") {
    if (!eventId) return;
    void fetch("/api/growth/shares", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, channel }),
      keepalive: true,
    }).catch(() => {});
  }

  async function handleShare() {
    const url = window.location.href;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: summary, url });
        recordShare("native_share");
        return;
      } catch {
        // User cancelled or share unsupported — fall through to clipboard
      }
    }

    let didCopy = false;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        didCopy = true;
      } catch {
        // Fall through to temporary textarea copy fallback
      }
    }

    if (!didCopy && typeof document !== "undefined") {
      try {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        didCopy = document.execCommand("copy");
        document.body.removeChild(input);
      } catch {
        // Ignore fallback copy errors cleanly
      }
    }

    if (didCopy) {
      recordShare("clipboard");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <motion.button
      type="button"
      onClick={handleShare}
      whileTap={{ scale: 0.95 }}
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
        tone === "dark"
          ? "border-[var(--border-dark-strong)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] hover:border-[var(--accent-lime)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
      }`}
    >
      {copied ? (
        <>
          <Check
            className={`h-4 w-4 ${
              tone === "dark" ? "text-[var(--accent-lime)]" : "text-[var(--brand-primary)]"
            }`}
            aria-hidden="true"
          />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>Share</span>
        </>
      )}
    </motion.button>
  );
}
