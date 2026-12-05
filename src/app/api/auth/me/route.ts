import { NextResponse } from "next/server";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import { handleApiError } from "@/server/modules/http/security";

export async function GET() {
  try {
    const session = await getCurrentSession();
    return NextResponse.json(
      { user: session?.user ?? null },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
