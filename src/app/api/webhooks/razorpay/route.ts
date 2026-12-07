import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureSeeded } from "@/db/seed";
import { handleApiError } from "@/server/modules/http/security";
import { logServerEvent } from "@/server/modules/observability/logger";
import { processRazorpayWebhook } from "@/server/modules/payments/service";

/**
 * Razorpay Sandbox Webhook Endpoint.
 * Reads unparsed raw body and authenticates strictly via HMAC-SHA256 X-Razorpay-Signature.
 */
export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  try {
    const rawBody = await request.text();
    const signatureHeader = request.headers.get("x-razorpay-signature");
    const gatewayEventIdHeader = request.headers.get("x-razorpay-event-id");

    const db = await getDb();
    await ensureSeeded(db);

    const result = await processRazorpayWebhook(db, {
      rawBody,
      signatureHeader,
      gatewayEventIdHeader,
    });

    logServerEvent("info", "webhook.razorpay.processed", {
      ok: result.ok,
      eventType: result.eventType,
      processingStatus: result.processingStatus,
      latencyMs: Date.now() - startedAt,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    logServerEvent("warn", "webhook.razorpay.failed", {
      latencyMs: Date.now() - startedAt,
      error,
    });
    return handleApiError(error);
  }
}
