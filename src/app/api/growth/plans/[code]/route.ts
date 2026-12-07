import { connection, NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertAuthenticated } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getPublicGroupPlanView,
  updateGroupPlanParticipation,
} from "@/server/modules/growth/social-groups";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  await connection();
  try {
    const { code } = await context.params;
    const session = await getCurrentSession();
    const db = await getDb();
    await ensureSeeded(db);

    const plan = await getPublicGroupPlanView(db, {
      planCode: code.toUpperCase(),
      viewerUserId: session?.user.userId,
    });

    if (!plan) {
      return NextResponse.json({ error: "Group plan not found." }, { status: 404 });
    }

    return NextResponse.json({ plan }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertAuthenticated(await getCurrentSession());
    const { code } = await context.params;
    const body = await request.json();
    const db = await getDb();
    await ensureSeeded(db);

    const result = await updateGroupPlanParticipation(db, {
      userId: session.user.userId,
      planCode: code.toUpperCase(),
      rawInput: body,
    });

    return NextResponse.json({ participation: result }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
