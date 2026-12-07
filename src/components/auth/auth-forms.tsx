"use client";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getSafeNextPath } from "@/lib/supabase/config";
import type { LocalitySummary } from "@/server/modules/taxonomy/service";

export interface DemoAccountOption {
  email: string;
  displayName: string;
  roleLabel: string;
}

interface LoginFormProps {
  nextPath?: string | null;
  initialError?: string | null;
  supabaseAuthEnabled?: boolean;
  demoAccounts?: DemoAccountOption[];
  demoPassword?: string;
}

export function LoginForm({
  nextPath,
  initialError = null,
  supabaseAuthEnabled = false,
  demoAccounts = [],
  demoPassword = "",
}: LoginFormProps) {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"password" | "magic_link">(
    "password",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  async function submitCredentials(targetEmail: string, targetPassword: string) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          password: targetPassword,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(data.error || "Unable to sign in. Check your credentials.");
        return;
      }

      router.push(getSafeNextPath(nextPath));
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitMagicLink(targetEmail: string) {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail,
          next: nextPath ? getSafeNextPath(nextPath) : "/",
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setError(data.error || "Unable to send sign-in link.");
        return;
      }

      setNotice(
        data.message || "Check your email for a one-click sign-in link.",
      );
    } catch {
      setError("Network error while requesting sign-in link.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (authMode === "magic_link") {
      void submitMagicLink(email);
      return;
    }
    void submitCredentials(email, password);
  }

  return (
    <div className="space-y-6">
      {supabaseAuthEnabled ? (
        <div
          role="tablist"
          aria-label="Sign-in method"
          className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "password"}
            onClick={() => {
              setAuthMode("password");
              setError(null);
              setNotice(null);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors ${
              authMode === "password"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Password
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "magic_link"}
            onClick={() => {
              setAuthMode("magic_link");
              setError(null);
              setNotice(null);
            }}
            className={`inline-flex min-h-[38px] items-center justify-center rounded-md px-3 text-xs font-semibold transition-colors ${
              authMode === "magic_link"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Email link
          </button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-[#B9DEC9] bg-[var(--status-success-bg)] p-3 text-sm text-[var(--status-success-fg)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
          >
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        {authMode === "password" ? (
          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-coral)] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {authMode === "magic_link" ? "Sending link…" : "Signing in…"}
            </>
          ) : authMode === "magic_link" ? (
            <>
              <Mail className="h-4 w-4" />
              Send sign-in link
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      {demoAccounts.length > 0 ? (
        <div className="rounded-lg border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] p-4">
          <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-gold-ink)]">
            Sample accounts (Development only)
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Authenticate immediately as a seeded role to test workspaces and
            access rules.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(demoPassword);
                  void submitCredentials(acc.email, demoPassword);
                }}
                className="flex flex-col items-start rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left transition-colors hover:border-[var(--brand-primary)] disabled:opacity-60"
              >
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {acc.roleLabel}
                </span>
                <span className="w-full truncate text-[11px] text-[var(--text-muted)]">
                  {acc.email}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="text-center text-sm text-[var(--text-secondary)]">
        New to DESTIVA?{" "}
        <Link
          href={
            nextPath
              ? `/auth/register?next=${encodeURIComponent(getSafeNextPath(nextPath))}`
              : "/auth/register"
          }
          className="font-semibold text-[var(--brand-primary)] underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}

interface RegisterFormProps {
  nextPath?: string | null;
  initialReferralCode?: string | null;
  cityName: string;
  citySlug: string;
  localities: LocalitySummary[];
}

export function RegisterForm({
  nextPath,
  initialReferralCode,
  cityName,
  citySlug,
  localities,
}: RegisterFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localitySlug, setLocalitySlug] = useState("");
  const [referralCode, setReferralCode] = useState(
    initialReferralCode?.trim().toUpperCase() ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setConfirmationMessage(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          email,
          password,
          citySlug,
          localitySlug: localitySlug || undefined,
          referralCode: referralCode.trim() || undefined,
          next: nextPath ? getSafeNextPath(nextPath) : undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        requiresEmailVerification?: boolean;
        message?: string;
      };

      if (!response.ok) {
        setError(data.error || "Unable to create account.");
        return;
      }

      if (data.requiresEmailVerification) {
        setConfirmationMessage(
          data.message ||
            "Check your email for a confirmation link to activate your account.",
        );
        return;
      }

      router.push(getSafeNextPath(nextPath));
      router.refresh();
    } catch {
      setError("Network error while creating account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {confirmationMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[#B9DEC9] bg-[var(--status-success-bg)] p-4 text-sm text-[var(--status-success-fg)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Confirm your email address</p>
            <p>{confirmationMessage}</p>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#ECC4B9] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-fg)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="register-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
          >
            Display name
          </label>
          <input
            id="register-name"
            name="displayName"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
          >
            Email address
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
          >
            Password
          </label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
        </div>

        {localities.length > 0 ? (
          <div>
            <label
              htmlFor="register-locality"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
            >
              Preferred neighbourhood in {cityName}{" "}
              <span className="font-normal lowercase text-[var(--text-muted)]">
                (optional)
              </span>
            </label>
            <select
              id="register-locality"
              name="localitySlug"
              value={localitySlug}
              onChange={(e) => setLocalitySlug(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
            >
              <option value="">All of {cityName}</option>
              {localities.map((loc) => (
                <option key={loc.id} value={loc.slug}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="register-referral-code"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]"
          >
            Referral code{" "}
            <span className="font-normal lowercase text-[var(--text-muted)]">
              (optional)
            </span>
          </label>
          <input
            id="register-referral-code"
            name="referralCode"
            type="text"
            maxLength={32}
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
            placeholder="e.g. DST-ABC123"
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 font-mono-tech text-sm uppercase text-[var(--text-primary)] placeholder:normal-case placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
          />
          {initialReferralCode ? (
            <p className="mt-1 text-[11px] font-medium text-[#153D32]">
              Invite applied: unlock non-monetary explorer perks when your first booking is confirmed.
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-coral)] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-[#101317] transition-colors hover:bg-[var(--accent-coral-hover)] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account…
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--text-secondary)]">
        Already have an account?{" "}
        <Link
          href={
            nextPath
              ? `/auth/login?next=${encodeURIComponent(getSafeNextPath(nextPath))}`
              : "/auth/login"
          }
          className="font-semibold text-[var(--brand-primary)] underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
