import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/server/modules/auth/rate-limit";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  getClientIp,
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { saveUploadedPoster } from "@/server/modules/storage/local";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertHasRole(await getCurrentSession(), [
      "organiser",
      "admin",
    ]);

    const ip = getClientIp(request);
    const rate = checkRateLimit(
      `uploads:poster:${session.user.userId}:${ip}`,
      25,
      15 * 60_000,
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait before trying again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: "Select an image file to upload." },
        { status: 400 },
      );
    }

    const saved = await saveUploadedPoster(file);
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
