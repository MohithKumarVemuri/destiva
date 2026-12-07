import { sql } from "drizzle-orm";
import { getServerEnv } from "@/config/env";
import { getDb } from "./index";

const EXPECTED_TABLES = [
  "audit_logs",
  "categories",
  "cities",
  "localities",
  "profiles",
  "sessions",
  "user_roles",
  "users",
  "event_media",
  "events",
  "organizers",
  "saved_items",
  "venues",
  "bookings",
  "notifications",
  "ticket_checkins",
  "tickets",
  "moderation_reports",
  "venue_facilities",
  "venue_reservations",
  "venue_slot_blocks",
  "payment_refunds",
  "payment_transactions",
  "webhook_events",
  "analytics_events",
  "group_plan_participants",
  "group_plans",
  "loyalty_badges",
  "recently_viewed_events",
  "referral_profiles",
  "referrals",
] as const;

function extractRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) {
    return result as T[];
  }
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows: unknown }).rows)
  ) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

async function main() {
  const env = getServerEnv();
  const db = await getDb();

  const tableResult = await db.execute(sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
  `);
  const tableRows = extractRows<{ table_name: string }>(tableResult);
  const presentTables = new Set(tableRows.map((row) => row.table_name));
  const missingTables = EXPECTED_TABLES.filter((t) => !presentTables.has(t));

  if (missingTables.length > 0) {
    throw new Error(
      `Missing expected public tables: ${missingTables.join(", ")}. Run npm run db:migrate first.`,
    );
  }

  const indexResult = await db.execute(sql`
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
  `);
  const indexRows = extractRows<{ indexname: string }>(indexResult);

  const countResult = await db.execute(sql`
    SELECT
      (SELECT count(*)::text FROM cities) AS cities_count,
      (SELECT count(*)::text FROM localities) AS localities_count,
      (SELECT count(*)::text FROM categories) AS categories_count,
      (SELECT count(*)::text FROM users WHERE is_demo_account = true) AS demo_users_count,
      (SELECT count(*)::text FROM events WHERE is_demo_content = true) AS demo_events_count
  `);
  const counts = extractRows<{
    cities_count: string;
    localities_count: string;
    categories_count: string;
    demo_users_count: string;
    demo_events_count: string;
  }>(countResult);

  const summary = counts[0];
  if (
    env.NODE_ENV === "production" &&
    (Number(summary?.demo_users_count ?? 0) > 0 ||
      Number(summary?.demo_events_count ?? 0) > 0)
  ) {
    console.warn(
      "Warning: demo accounts or demo content exist in a NODE_ENV=production database.",
    );
  }

  console.log("Database verification passed:", {
    mode: env.DATABASE_URL ? "postgresql" : "pglite",
    tablesVerified: EXPECTED_TABLES.length,
    indexesFound: indexRows.length,
    ...summary,
  });
  process.exit(0);
}

main().catch((err) => {
  console.error("Database verification failed:", err);
  process.exit(1);
});
