import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import {
  listAdminUsers,
  updateAdminUserRoleOrStatus,
} from "@/server/modules/admin/users";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

export async function GET() {
  await connection();
  try {
    assertHasRole(await getCurrentSession(), ["admin"]);
    const db = await getDb();
    await ensureSeeded(db);
    const users = await listAdminUsers(db);
    return NextResponse.json({ users }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertHasRole(await getCurrentSession(), ["admin"]);
    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `admin:users:${session.user.userId}:${ip}`,
      60,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many admin user requests. Please wait." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const db = await getDb();
    await ensureSeeded(db);
    const updated = await updateAdminUserRoleOrStatus(db, {
      actorUserId: session.user.userId,
      rawInput: body,
    });
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
