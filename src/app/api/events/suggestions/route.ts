import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { getSearchSuggestions } from "@/server/modules/discovery/service";
import { getClientIp, handleApiError } from "@/server/modules/http/security";

const querySchema = z.object({
  q: z.string().trim().max(80).default(""),
  city: z.string().trim().max(64).optional(),
});

export async function GET(request: NextRequest) {
  await connection();
  const ip = getClientIp(request);
  const rate = checkRateLimit(`events:suggestions:${ip}`, 180, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  try {
    const parsed = querySchema.parse({
      q: request.nextUrl.searchParams.get("q") ?? "",
      city: request.nextUrl.searchParams.get("city") || undefined,
    });

    const db = await getDb();
    await ensureSeeded(db);

    const suggestions = await getSearchSuggestions(db, {
      citySlug: parsed.city ?? brandConfig.defaultCitySlug,
      q: parsed.q,
    });

    return NextResponse.json(suggestions, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
