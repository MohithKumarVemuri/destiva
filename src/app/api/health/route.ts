import { sql } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { getServerEnv } from "@/config/env";
import { getDb } from "@/db";
import { logServerEvent } from "@/server/modules/observability/logger";

export async function GET() {
  await connection();
  const startedAt = Date.now();
  try {
    const env = getServerEnv();
    const db = await getDb();
    await db.execute(sql`SELECT 1 FROM cities LIMIT 1`);
    const latencyMs = Date.now() - startedAt;

    return NextResponse.json({
      status: "ok",
      database: "ready",
      storageMode: env.STORAGE_DRIVER,
      paymentMode: env.PAYMENT_GATEWAY_MODE,
      latencyMs,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logServerEvent("error", "health.check_failed", { error });
    return NextResponse.json(
      {
        status: "error",
        database: "unavailable",
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
