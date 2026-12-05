import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { logoutUser } from "@/server/modules/auth/service";
import {
  getSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/server/modules/auth/session";
import { clearSessionCookie } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const db = await getDb();
    const session = rawToken ? await getSessionByRawToken(db, rawToken) : null;

    await logoutUser(db, rawToken, session?.user.userId);
    await clearSessionCookie();

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
