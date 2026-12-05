import { ShieldAlert } from "lucide-react";
import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-bold text-[var(--text-primary)]">
        Access restricted
      </h1>
      <p className="mt-2 text-sm text-[var(--text-secondary)]">
        Your current account does not hold the role required to view this
        workspace. Role permissions are enforced on the server.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--brand-primary)] px-4 py-2 text-xs font-semibold text-[var(--text-inverse)] hover:bg-[var(--brand-primary-hover)]"
        >
          Back to Discover
        </Link>
        <Link
          href="/profile"
          className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
        >
          View my roles
        </Link>
      </div>
    </div>
  );
}
