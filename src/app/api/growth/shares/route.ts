import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { recordExperienceShare } from "@/server/modules/growth/social-groups";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";

const shareInputSchema = z.object({
  eventId: z.string().uuid(),
  channel: z.string().trim().max(40).default("link_share"),
});

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`growth:share:${ip}`, 40, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many share events recorded." },
        { status: 429 },
      );
    }

    const rawBody = await request.json();
    const input = shareInputSchema.parse(rawBody);
    const session = await getCurrentSession();
    const db = await getDb();
    await ensureSeeded(db);

    const res = await recordExperienceShare(db, {
      userId: session?.user.userId ?? null,
      eventId: input.eventId,
      channel: input.channel,
    });

    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
