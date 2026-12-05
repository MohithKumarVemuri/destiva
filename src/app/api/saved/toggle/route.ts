import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import {
  toggleSavedEvent,
  toggleSavedItemSchema,
} from "@/server/modules/saved/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertAuthenticated(await getCurrentSession());

    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `saved:toggle:${session.user.userId}:${ip}`,
      60,
      60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many save actions. Please wait a moment." },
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

    const parsed = toggleSavedItemSchema.parse(body);
    if (parsed.itemType !== "event") {
      return NextResponse.json(
        { error: "Only event saving is supported in this release." },
        { status: 400 },
      );
    }

    const db = await getDb();
    await ensureSeeded(db);

    const result = await toggleSavedEvent(db, {
      userId: session.user.userId,
      itemId: parsed.itemId,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
