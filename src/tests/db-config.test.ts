import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSupabaseTransactionPooler,
  resolvePostgresConnectionOptions,
} from "@/db";

describe("Supabase & PostgreSQL Connection Options", () => {
  it("detects Supabase Supavisor transaction pooler URLs", () => {
    assert.equal(
      isSupabaseTransactionPooler(
        "postgresql://postgres.abcd:pass@aws-0-ap-south-1.pooler.supabase.com:6543/postgres",
      ),
      true,
    );
    assert.equal(
      isSupabaseTransactionPooler(
        "postgresql://postgres.abcd:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
      ),
      false,
    );
    assert.equal(
      isSupabaseTransactionPooler(
        "postgresql://postgres:pass@db.abcd.supabase.co:5432/postgres",
      ),
      false,
    );
    assert.equal(
      isSupabaseTransactionPooler(
        "postgresql://postgres:pass@localhost:6543/postgres?pgbouncer=true",
      ),
      true,
    );
  });

  it("disables prepared statements and limits pool size on Supabase transaction pooler", () => {
    const opts = resolvePostgresConnectionOptions(
      "postgresql://postgres.abcd:pass@aws-0-ap-south-1.pooler.supabase.com:6543/postgres",
      {
        NODE_ENV: "production",
        DATABASE_SSL: "auto",
        DATABASE_PREPARE: "auto",
        DATABASE_POOL_MAX: undefined,
      },
    );

    assert.equal(opts.prepare, false);
    assert.equal(opts.ssl, "require");
    assert.equal(opts.max, 5);
    assert.equal(opts.max_pipeline, 1);
    assert.equal(opts.fetch_types, false);
    assert.equal(opts.queue_timeout, 10);
    assert.equal(opts.query_timeout, 15);
  });

  it("allows prepared statements on direct Supabase port 5432 and localhost without SSL", () => {
    const directSupabase = resolvePostgresConnectionOptions(
      "postgresql://postgres:pass@db.abcd.supabase.co:5432/postgres",
      {
        NODE_ENV: "production",
        DATABASE_SSL: "auto",
        DATABASE_PREPARE: "auto",
        DATABASE_POOL_MAX: undefined,
      },
    );
    assert.equal(directSupabase.prepare, true);
    assert.equal(directSupabase.ssl, "require");
    assert.equal(directSupabase.max, 5);

    const localDev = resolvePostgresConnectionOptions(
      "postgresql://postgres:postgres@localhost:5432/destiva_dev",
      {
        NODE_ENV: "development",
        DATABASE_SSL: "auto",
        DATABASE_PREPARE: "auto",
        DATABASE_POOL_MAX: undefined,
      },
    );
    assert.equal(localDev.prepare, true);
    assert.equal(localDev.ssl, false);
    assert.equal(localDev.max, 10);
  });
});
