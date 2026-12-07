import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { markNotificationsRead } from "@/server/modules/notifications/service";

const readSchema = z.object({
  notificationId: z.string().uuid().optional(),
  markAll: z.boolean().optional(),
  audience: z.enum(["attendee", "organiser", "venue", "system"]).optional(),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertAuthenticated(await getCurrentSession());
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    const parsed = readSchema.parse(body);
    const db = await getDb();
    await ensureSeeded(db);

    const result = await markNotificationsRead(db, session.user.userId, parsed);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
