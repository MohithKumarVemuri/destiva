import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { settleSandboxRefundViaGatewayWebhook } from "@/server/modules/payments/refunds";

const settleBodySchema = z.object({
  outcome: z.enum(["completed", "failed"]),
  failureReason: z.string().trim().max(240).optional(),
});

export async function POST(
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
    const session = assertHasRole(await getCurrentSession(), ["admin"]);
    const { id } = await context.params;
    const rawBody = await request.json();
    const input = settleBodySchema.parse(rawBody);

    const db = await getDb();
    await ensureSeeded(db);

    const refund = await settleSandboxRefundViaGatewayWebhook(db, {
      actorUserId: session.user.userId,
      refundId: id,
      outcome: input.outcome,
      failureReason: input.failureReason,
    });

    return NextResponse.json({ refund }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
