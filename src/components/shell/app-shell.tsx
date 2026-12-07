import { connection } from "next/server";
import type { ReactNode } from "react";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { logServerEvent } from "@/server/modules/observability/logger";
import { resolveActiveLocationContext } from "@/server/modules/preferences/location-cookies";
import { AppShellClient } from "./app-shell-client";

async function loadAppShellData() {
  const t0 = Date.now();
  const db = await getDb();
  const tSeed = Date.now();
  await ensureSeeded(db);
  const seedMs = Date.now() - tSeed;

  const tSess = Date.now();
  const session = await getCurrentSession();
  const sessionMs = Date.now() - tSess;

  const tLoc = Date.now();
  const locationContext = await resolveActiveLocationContext(db, session);
  const locMs = Date.now() - tLoc;
  const totalMs = Date.now() - t0;
  if (totalMs > 2000) {
    logServerEvent("warn", "ssr.appshell.slow", {
      totalMs,
      seedMs,
      sessionMs,
      locMs,
    });
  }
  return { session, locationContext };
}

export async function AppShell({ children }: { children: ReactNode }) {
  await connection();
  const { session, locationContext } = await loadAppShellData();
  const env = getServerEnv();
  const isDemoMode =
    !isSupabaseAuthEnabled() &&
    env.ENABLE_DEMO_SEED &&
    env.NODE_ENV !== "production";

  return (
    <AppShellClient
      user={session?.user ?? null}
      cities={locationContext.allCities}
      selectedCity={locationContext.selectedCity}
      selectedLocality={locationContext.selectedLocality}
      isDemoMode={isDemoMode}
    >
      {children}
    </AppShellClient>
  );
}

export function AppShellSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-dark)] bg-[#101317]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="h-8 w-28 animate-pulse rounded-md bg-[#202A32]" />
            <div className="h-8 w-36 animate-pulse rounded-full bg-[#202A32]" />
          </div>
          <div className="h-8 w-24 animate-pulse rounded-full bg-[#202A32]" />
        </div>
      </header>
      <main className="flex-1">
        {children ?? (
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-muted)]" />
          </div>
        )}
      </main>
    </div>
  );
}
