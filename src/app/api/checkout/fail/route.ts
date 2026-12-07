import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { failOrAbandonCheckout } from "@/server/modules/payments/service";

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

    const db = await getDb();
    await ensureSeeded(db);

    const result = await failOrAbandonCheckout(db, {
      actorUserId: session.user.userId,
      rawInput: body,
    });

    return NextResponse.json({ booking: result }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
