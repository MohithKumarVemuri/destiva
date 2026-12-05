import { cookies } from "next/headers";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import {
  getSessionByRawToken,
  SESSION_COOKIE_NAME,
  type SessionContext,
} from "./session";

export async function getCurrentSession(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }
  const db = await getDb();
  return getSessionByRawToken(db, rawToken);
}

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
