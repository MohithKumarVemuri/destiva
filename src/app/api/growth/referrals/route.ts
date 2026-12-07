import { connection, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { getReferralDashboardForUser } from "@/server/modules/growth/referrals";
import { handleApiError } from "@/server/modules/http/security";

export async function GET() {
  await connection();
  try {
    const session = assertAuthenticated(await getCurrentSession());
    const db = await getDb();
    await ensureSeeded(db);

    const dashboard = await getReferralDashboardForUser(db, session.user.userId);
    return NextResponse.json({ dashboard }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
