import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/auth-forms";
import { BrandLogo } from "@/components/brand/brand-logo";
import { brandConfig } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import {
  DEMO_ACCOUNT_PASSWORD,
  DEMO_ACCOUNTS,
  ensureSeeded,
} from "@/db/seed";
import { getSafeNextPath, isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed:
    "Your sign-in link expired or could not be verified. Please try signing in again.",
  account_inactive:
    "This account is currently inactive. Contact support if you need help.",
  supabase_not_configured:
    "Supabase Auth is not configured for this environment.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const db = await getDb();
  await ensureSeeded(db);

  const session = await getCurrentSession();
  if (session) {
    redirect(getSafeNextPath(params.next));
  }

  const env = getServerEnv();
  const supabaseAuthEnabled = isSupabaseAuthEnabled();
  const isDemoMode =
    !supabaseAuthEnabled && env.ENABLE_DEMO_SEED && env.NODE_ENV !== "production";
  const initialError = params.error
    ? (AUTH_ERROR_MESSAGES[params.error] ?? "Unable to complete sign-in.")
    : null;

  return (
    <div className="mx-auto max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
      <div className="mb-6 border-b border-[var(--border-subtle)] pb-5">
        <BrandLogo />
        <h1 className="mt-4 font-display text-2xl font-bold text-[var(--text-primary)]">
          Sign in to {brandConfig.name}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Access saved experiences, upcoming registrations, and host workspaces.
        </p>
      </div>

      <LoginForm
        nextPath={params.next}
        initialError={initialError}
        supabaseAuthEnabled={supabaseAuthEnabled}
        demoAccounts={
          isDemoMode
            ? DEMO_ACCOUNTS.map((a) => ({
                email: a.email,
                displayName: a.displayName,
                roleLabel: a.roleLabel,
              }))
            : []
        }
        demoPassword={isDemoMode ? DEMO_ACCOUNT_PASSWORD : ""}
      />
    </div>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-md animate-pulse rounded-xl bg-[var(--bg-muted)]" />
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
