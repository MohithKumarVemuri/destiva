import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { handleApiError } from "@/server/modules/http/security";
import { listNotificationsForUser } from "@/server/modules/notifications/service";

const querySchema = z.object({
  audience: z.enum(["all", "attendee", "organiser", "venue", "system"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export async function GET(request: NextRequest) {
  await connection();
  try {
    const session = assertAuthenticated(await getCurrentSession());
    const parsed = querySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );

    const db = await getDb();
    await ensureSeeded(db);

    const result = await listNotificationsForUser(db, session.user.userId, {
      audience: parsed.audience,
      limit: parsed.limit,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
