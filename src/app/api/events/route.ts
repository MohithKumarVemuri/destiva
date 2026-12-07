import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { searchPublishedEvents } from "@/server/modules/discovery/service";
import { getClientIp, handleApiError } from "@/server/modules/http/security";
import { getSavedEventIdsForUser } from "@/server/modules/saved/service";

const querySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(64).optional(),
  locality: z.string().trim().max(64).optional(),
  category: z.string().trim().max(64).optional(),
  date: z.enum(["today", "tomorrow", "weekend", "custom"]).optional(),
  from: z.string().trim().max(20).optional(),
  to: z.string().trim().max(20).optional(),
  price: z.enum(["all", "free", "paid"]).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  setting: z.enum(["all", "indoor", "outdoor"]).optional(),
  availableOnly: z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((v) => v === "true" || v === "1"),
  sort: z
    .enum(["recommended", "popular", "soonest", "nearest", "price_asc"])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export async function GET(request: NextRequest) {
  await connection();
  const ip = getClientIp(request);
  const rate = checkRateLimit(`events:search:${ip}`, 120, 60_000);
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
    const raw = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = querySchema.parse(raw);

    const db = await getDb();
    await ensureSeeded(db);

    const session = await getCurrentSession();
    const savedIds = await getSavedEventIdsForUser(db, session?.user.userId);

    const result = await searchPublishedEvents(
      db,
      {
        q: parsed.q,
        citySlug: parsed.city ?? brandConfig.defaultCitySlug,
        localitySlug: parsed.locality,
        categorySlug: parsed.category,
        datePreset: parsed.date,
        dateFrom: parsed.from,
        dateTo: parsed.to,
        priceMode: parsed.price,
        minPrice: parsed.minPrice,
        maxPrice: parsed.maxPrice,
        indoorOutdoor: parsed.setting,
        availableOnly: parsed.availableOnly,
        sort: parsed.sort,
        limit: parsed.limit,
        offset: parsed.offset,
      },
      savedIds,
    );

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
