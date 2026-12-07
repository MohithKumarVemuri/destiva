import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().trim().optional(),
  DIRECT_URL: z.string().trim().optional(),
  PGLITE_DATA_DIR: z.string().trim().default("./data/pglite"),
  DATABASE_SSL: z.enum(["auto", "require", "disable"]).default("auto"),
  DATABASE_PREPARE: z.enum(["auto", "true", "false"]).default("auto"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(20).optional(),
  DATABASE_AUTO_MIGRATE: z.enum(["auto", "true", "false"]).default("auto"),
  SESSION_SECRET: z
    .string()
    .min(16, "SESSION_SECRET must be at least 16 characters")
    .default("dev-only-change-me-before-production-32chars"),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  ENABLE_DEMO_SEED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  NEXT_PUBLIC_APP_URL: z.string().trim().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().trim().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional(),
  SUPABASE_SECRET_KEY: z.string().trim().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional(),
  STORAGE_DRIVER: z.enum(["local", "supabase"]).default("local"),
  SUPABASE_STORAGE_BUCKET: z.string().trim().default("posters"),
  PAYMENT_GATEWAY_MODE: z
    .enum(["sandbox", "razorpay_test"])
    .default("sandbox"),
  RAZORPAY_KEY_ID: z.string().trim().optional(),
  RAZORPAY_KEY_SECRET: z.string().trim().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional(),
  PAYMENT_ALLOW_LIVE_MODE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  PAYMENT_PLATFORM_FEE_BPS: z.coerce.number().int().min(0).max(2000).default(0),
  PAYMENT_TAX_ON_FEE_BPS: z.coerce.number().int().min(0).max(3000).default(0),
  CHECKOUT_HOLD_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    DIRECT_URL: process.env.DIRECT_URL || undefined,
    PGLITE_DATA_DIR: process.env.PGLITE_DATA_DIR || undefined,
    DATABASE_SSL: process.env.DATABASE_SSL || undefined,
    DATABASE_PREPARE: process.env.DATABASE_PREPARE || undefined,
    DATABASE_POOL_MAX: process.env.DATABASE_POOL_MAX || undefined,
    DATABASE_AUTO_MIGRATE: process.env.DATABASE_AUTO_MIGRATE || undefined,
    SESSION_SECRET: process.env.SESSION_SECRET || undefined,
    SESSION_TTL_DAYS: process.env.SESSION_TTL_DAYS || undefined,
    ENABLE_DEMO_SEED: process.env.ENABLE_DEMO_SEED || undefined,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY || undefined,
    SUPABASE_SERVICE_ROLE_KEY:
      process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    STORAGE_DRIVER: process.env.STORAGE_DRIVER || undefined,
    SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET || undefined,
    PAYMENT_GATEWAY_MODE: process.env.PAYMENT_GATEWAY_MODE || undefined,
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || undefined,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || undefined,
    RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || undefined,
    PAYMENT_ALLOW_LIVE_MODE: process.env.PAYMENT_ALLOW_LIVE_MODE || undefined,
    PAYMENT_PLATFORM_FEE_BPS: process.env.PAYMENT_PLATFORM_FEE_BPS || undefined,
    PAYMENT_TAX_ON_FEE_BPS: process.env.PAYMENT_TAX_ON_FEE_BPS || undefined,
    CHECKOUT_HOLD_MINUTES: process.env.CHECKOUT_HOLD_MINUTES || undefined,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${parsed.error.message}`,
    );
  }

  if (
    parsed.data.RAZORPAY_KEY_ID?.startsWith("rzp_live_") &&
    !parsed.data.PAYMENT_ALLOW_LIVE_MODE
  ) {
    throw new Error(
      "Live Razorpay credentials (rzp_live_*) are blocked in sandbox mode. Use rzp_test_* test keys or deterministic sandbox mode.",
    );
  }

  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.SESSION_SECRET.startsWith("dev-only-")
  ) {
    throw new Error(
      "Production requires a secure SESSION_SECRET in server environment variables.",
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function clearEnvCacheForTest(): void {
  cachedEnv = null;
}
