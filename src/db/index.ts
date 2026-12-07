import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { getServerEnv, type ServerEnv } from "@/config/env";
import * as schema from "./schema";

export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

interface DbSingleton {
  db: AppDatabase;
  pglite?: PGlite;
  pgClient?: ReturnType<typeof postgres>;
  ready: Promise<AppDatabase>;
}

const globalForDb = globalThis as typeof globalThis & {
  __destivaDbSingleton?: DbSingleton;
};

function resolveMigrationsFolder(): string {
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "drizzle");
}

function isLocalhostUrl(connectionUrl: string): boolean {
  try {
    const parsed = new URL(connectionUrl);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1"
    );
  } catch {
    return false;
  }
}

export function isSupabaseTransactionPooler(connectionUrl: string): boolean {
  try {
    const parsed = new URL(connectionUrl);
    const port = parsed.port;
    const isPoolerHost = parsed.hostname.includes("pooler.supabase.");
    const hasPgBouncerParam = parsed.searchParams.get("pgbouncer") === "true";
    return port === "6543" || (isPoolerHost && port !== "5432") || hasPgBouncerParam;
  } catch {
    return connectionUrl.includes(":6543");
  }
}

export interface PostgresConnectionOptions {
  max: number;
  idle_timeout: number;
  connect_timeout: number;
  prepare: boolean;
  ssl: "require" | false;
  max_pipeline: number;
  fetch_types: boolean;
  queue_timeout: number;
  query_timeout: number;
  max_lifetime: number;
  keep_alive: number;
}

export function resolvePostgresConnectionOptions(
  connectionUrl: string,
  env: Pick<
    ServerEnv,
    "NODE_ENV" | "DATABASE_SSL" | "DATABASE_PREPARE" | "DATABASE_POOL_MAX"
  >,
): PostgresConnectionOptions {
  const isProd = env.NODE_ENV === "production";
  const isLocal = isLocalhostUrl(connectionUrl);
  const isPooler = isSupabaseTransactionPooler(connectionUrl);

  let ssl: "require" | false;
  if (env.DATABASE_SSL === "require") {
    ssl = "require";
  } else if (env.DATABASE_SSL === "disable") {
    ssl = false;
  } else {
    // Auto: enforce TLS for remote/Supabase hosts or production, omit for localhost dev
    ssl = !isLocal || isProd ? "require" : false;
  }

  let prepare: boolean;
  if (env.DATABASE_PREPARE === "true") {
    prepare = true;
  } else if (env.DATABASE_PREPARE === "false") {
    prepare = false;
  } else {
    // Supabase Supavisor transaction pooler (port 6543) does not support prepared statements
    prepare = !isPooler;
  }

  const max = env.DATABASE_POOL_MAX ?? (isProd || isPooler ? 5 : 10);

  return {
    max,
    idle_timeout: isProd || isPooler ? 10 : 20,
    connect_timeout: 10,
    prepare,
    ssl,
    // Disable query pipelining & pg_type auto-fetching over Supavisor transaction pooler
    // and enforce bounded queue/query timeouts so serverless SSR never hangs 300s silently.
    max_pipeline: isPooler ? 1 : 100,
    fetch_types: false,
    queue_timeout: 10,
    query_timeout: 15,
    max_lifetime: 300,
    keep_alive: 15,
  };
}

function shouldAutoMigrateExternalPg(env: ServerEnv): boolean {
  if (env.DATABASE_AUTO_MIGRATE === "true") return true;
  if (env.DATABASE_AUTO_MIGRATE === "false") return false;
  // In production hosted PostgreSQL (e.g. Supabase), run `npm run db:migrate` explicitly
  return env.NODE_ENV !== "production";
}

function createDbSingleton(dataDirOverride?: string): DbSingleton {
  const env = getServerEnv();
  const migrationsFolder = resolveMigrationsFolder();

  if (env.DATABASE_URL && !dataDirOverride) {
    const pgOptions = resolvePostgresConnectionOptions(env.DATABASE_URL, env);
    const pgClient = postgres(env.DATABASE_URL, pgOptions);
    const db = drizzlePg(pgClient, { schema });
    const ready = (async () => {
      if (shouldAutoMigrateExternalPg(env) && fs.existsSync(migrationsFolder)) {
        // Prefer DIRECT_URL for DDL migrations if supplied when auto-migrating
        if (env.DIRECT_URL && env.DIRECT_URL !== env.DATABASE_URL) {
          const directOptions = resolvePostgresConnectionOptions(env.DIRECT_URL, env);
          const directClient = postgres(env.DIRECT_URL, {
            ...directOptions,
            max: 1,
          });
          try {
            const directDb = drizzlePg(directClient, { schema });
            await migratePg(directDb, { migrationsFolder });
          } finally {
            await directClient.end({ timeout: 5 });
          }
        } else {
          await migratePg(db, { migrationsFolder });
        }
      }
      return db;
    })();
    return { db, pgClient, ready };
  }

  if (env.NODE_ENV === "production" && !dataDirOverride) {
    throw new Error(
      "Production requires DATABASE_URL (hosted PostgreSQL / Supabase). Embedded PGlite fallback is disabled in production.",
    );
  }

  const targetDir = dataDirOverride ?? env.PGLITE_DATA_DIR;
  if (targetDir !== "memory://") {
    fs.mkdirSync(path.resolve(/*turbopackIgnore: true*/ process.cwd(), targetDir), {
      recursive: true,
    });
  }

  const pglite = new PGlite(
    targetDir === "memory://"
      ? "memory://"
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), targetDir),
  );
  const db = drizzlePglite(pglite, { schema });

  const ready = (async () => {
    await pglite.waitReady;
    if (fs.existsSync(migrationsFolder)) {
      await migratePglite(db, { migrationsFolder });
    }
    return db;
  })();

  return { db, pglite, ready };
}

export async function getDb(): Promise<AppDatabase> {
  if (!globalForDb.__destivaDbSingleton) {
    const singleton = createDbSingleton();
    singleton.ready = singleton.ready.catch((err) => {
      if (globalForDb.__destivaDbSingleton === singleton) {
        globalForDb.__destivaDbSingleton = undefined;
      }
      throw err;
    });
    globalForDb.__destivaDbSingleton = singleton;
  }
  return globalForDb.__destivaDbSingleton.ready;
}

/**
 * Creates an isolated in-memory PostgreSQL database instance for automated tests.
 */
export async function createTestDb(): Promise<{
  db: PgliteDatabase<typeof schema>;
  close: () => Promise<void>;
}> {
  const migrationsFolder = resolveMigrationsFolder();
  const pglite = new PGlite("memory://");
  await pglite.waitReady;
  const db = drizzlePglite(pglite, { schema });
  if (fs.existsSync(migrationsFolder)) {
    await migratePglite(db, { migrationsFolder });
  }
  return {
    db,
    close: () => pglite.close(),
  };
}
