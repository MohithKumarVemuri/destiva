import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { assertHasRole } from "@/server/modules/auth/rbac";
import { getCurrentSession } from "@/server/modules/auth/session-cookies";
import {
  handleApiError,
  verifySameOrigin,
} from "@/server/modules/http/security";
import { recordAuditLog } from "@/server/modules/audit/service";
import {
  moderateEventListing,
  resolveModerationReport,
  reviewEntityVerification,
} from "@/server/modules/moderation/service";
import {
  createMarketplaceCategory,
  createMarketplaceLocality,
} from "@/server/modules/taxonomy/service";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 },
    );
  }

  try {
    const session = assertHasRole(await getCurrentSession(), ["admin"]);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      !("kind" in body) ||
      typeof (body as { kind?: unknown }).kind !== "string"
    ) {
      return NextResponse.json(
        { error: "Missing moderation action kind." },
        { status: 400 },
      );
    }

    const db = await getDb();
    await ensureSeeded(db);
    const kind = (body as { kind: string }).kind;

    if (kind === "verify_entity") {
      const result = await reviewEntityVerification(db, {
        actorUserId: session.user.userId,
        rawInput: body,
      });
      return NextResponse.json(result, { status: 200 });
    }

    if (kind === "moderate_event") {
      const result = await moderateEventListing(db, {
        actorUserId: session.user.userId,
        rawInput: body,
      });
      return NextResponse.json(result, { status: 200 });
    }

    if (kind === "resolve_report") {
      const result = await resolveModerationReport(db, {
        actorUserId: session.user.userId,
        rawInput: body,
      });
      return NextResponse.json(result, { status: 200 });
    }

    if (kind === "create_category") {
      const result = await createMarketplaceCategory(db, body);
      await recordAuditLog(db, {
        actorUserId: session.user.userId,
        action: "admin.category_upserted",
        targetType: "category",
        targetId: result.id,
        metadata: { slug: result.slug, name: result.name },
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (kind === "create_locality") {
      const result = await createMarketplaceLocality(db, body);
      await recordAuditLog(db, {
        actorUserId: session.user.userId,
        action: "admin.locality_upserted",
        targetType: "locality",
        targetId: result.id,
        metadata: { slug: result.slug, name: result.name },
      });
      return NextResponse.json(result, { status: 201 });
    }

    return NextResponse.json(
      { error: "Unsupported moderation action kind." },
      { status: 400 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
