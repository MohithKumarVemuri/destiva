import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { isSupabaseAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAuditLog } from "@/server/modules/audit/service";
import { logoutUser } from "@/server/modules/auth/service";
import {
  getSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/server/modules/auth/session";
import { clearSessionCookie } from "@/server/modules/auth/session-cookies";
import { syncAndLoadSupabaseSession } from "@/server/modules/auth/supabase-sync";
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
    const db = await getDb();

    if (isSupabaseAuthEnabled()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const {
          data: { user: supabaseUser },
        } = await supabase.auth.getUser();
        const synced = supabaseUser
          ? await syncAndLoadSupabaseSession(db, supabaseUser)
          : null;

        await supabase.auth.signOut();

        if (synced) {
          await recordAuditLog(db, {
            actorUserId: synced.user.userId,
            action: "auth.logout",
            targetType: "user",
            targetId: synced.user.userId,
          });
        }
      }

      await clearSessionCookie();
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const session = rawToken ? await getSessionByRawToken(db, rawToken) : null;

    await logoutUser(db, rawToken, session?.user.userId);
    await clearSessionCookie();

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
