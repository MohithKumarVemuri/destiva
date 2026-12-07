import { ShieldAlert } from "lucide-react";
import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[var(--border-dark-strong)] bg-[#101317] p-8 text-center text-[#F5F2EB]">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-coral)]/20 text-[var(--accent-coral)]">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-bold">
        Access restricted
      </h1>
      <p className="mt-2 text-sm text-[var(--text-on-dark-muted)]">
        Your current account does not hold the role required to view this
        workspace. Role permissions are enforced on the server.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center rounded-full bg-[var(--accent-coral)] px-5 py-2 text-xs font-bold text-[#101317] hover:bg-[var(--accent-coral-hover)]"
        >
          Back to Discover
        </Link>
        <Link
          href="/profile"
          className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border-dark-strong)] bg-[#202A32] px-5 py-2 text-xs font-semibold text-[#F5F2EB] hover:border-[var(--accent-lime)]"
        >
          View my roles
        </Link>
      </div>
    </div>
  );
}
