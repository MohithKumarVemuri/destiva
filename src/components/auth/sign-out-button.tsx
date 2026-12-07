"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface SignOutButtonProps {
  variant?: "ghost" | "outline";
  tone?: "light" | "dark";
  className?: string;
}

export function SignOutButton({
  variant = "outline",
  tone = "light",
  className = "",
}: SignOutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    if (loading) return;
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  let base =
    "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]";
  if (tone === "dark") {
    base =
      variant === "outline"
        ? "border border-[var(--border-dark-strong)] bg-[var(--surface-slate)] text-[var(--text-on-dark)] hover:border-[var(--accent-coral)]"
        : "text-[var(--text-on-dark-muted)] hover:bg-[var(--surface-slate)] hover:text-[var(--text-on-dark)]";
  } else if (variant === "ghost") {
    base =
      "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]";
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${base} ${className}`}
    >
      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{loading ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}
