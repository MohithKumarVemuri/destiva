import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Prefer DIRECT_URL (port 5432) for Supabase schema migrations so DDL locks
    // and prepared statements bypass the transaction pooler (:6543).
    url:
      process.env.DIRECT_URL ||
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/destiva_dev",
  },
});
