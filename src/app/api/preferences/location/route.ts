import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { updateLocationPreference } from "@/server/modules/preferences/location";
import { setLocationCookies } from "@/server/modules/preferences/location-cookies";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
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

  try {
    const db = await getDb();
    await ensureSeeded(db);

    const session = await getCurrentSession();
    const updated = await updateLocationPreference(
      db,
      body as never,
      session?.user.userId,
    );

    await setLocationCookies(
      updated.city.slug,
      updated.locality?.slug ?? null,
    );

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
