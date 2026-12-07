import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { deleteVenueSlotBlock } from "@/server/modules/venues/service";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertHasRole(await getCurrentSession(), [
      "venue_manager",
      "admin",
    ]);
    const { id } = await context.params;

    const db = await getDb();
    await ensureSeeded(db);

    const result = await deleteVenueSlotBlock(db, {
      actorUserId: session.user.userId,
      isAdmin: session.user.roles.includes("admin"),
      blockId: id,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
