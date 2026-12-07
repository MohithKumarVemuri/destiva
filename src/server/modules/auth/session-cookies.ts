import { cookies } from "next/headers";
import { cache } from "react";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logServerEvent } from "@/server/modules/observability/logger";
import {
  getSessionByRawToken,
  SESSION_COOKIE_NAME,
  type SessionContext,
} from "./session";
import { syncAndLoadSupabaseSession } from "./supabase-sync";

export const getCurrentSession = cache(
  async (): Promise<SessionContext | null> => {
    const t0 = Date.now();
    if (isSupabaseAuthEnabled()) {
      const supabase = await createSupabaseServerClient();
      if (!supabase) {
        return null;
      }

      const { data, error } = await supabase.auth.getUser();
      const authMs = Date.now() - t0;
      if (error || !data.user) {
        if (authMs > 2000) {
          logServerEvent("warn", "auth.session.slow_get_user", { authMs });
        }
        return null;
      }

      const tDb = Date.now();
      const db = await getDb();
      const session = await syncAndLoadSupabaseSession(db, data.user);
      const dbMs = Date.now() - tDb;
      if (authMs + dbMs > 2000) {
        logServerEvent("warn", "auth.session.slow_load", { authMs, dbMs });
      }
      return session;
    }

    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) {
      return null;
    }
    const db = await getDb();
    return getSessionByRawToken(db, rawToken);
  },
);

export async function setSessionCookie(
  rawToken: string,
  expiresAt: Date,
): Promise<void> {
  const cookieStore = await cookies();
  const isProd = getServerEnv().NODE_ENV === "production";

  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
