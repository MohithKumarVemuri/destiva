type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "rawtoken",
  "tokenhash",
  "secret",
  "sessionsecret",
  "authorization",
  "cookie",
  "signature",
  "razorpay_signature",
  "signatureheader",
  "keysecret",
  "webhooksecret",
  "qrtoken",
  "qrtokencrypted",
  "qrtokenhash",
  "email",
  "toemail",
  "phone",
  "rawbody",
  "database_url",
  "direct_url",
  "supabase_secret_key",
  "supabase_service_role_key",
  "resend_api_key",
]);

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    if (value.startsWith("postgresql://") || value.startsWith("postgres://")) {
      return "[REDACTED_DB_URI]";
    }
    return value.length > 300 ? `${value.slice(0, 300)}...` : value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message.slice(0, 300),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactValue(entry, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

/**
 * Structured, PII- and secret-redacted logger for production observability.
 * Never logs passwords, session tokens, payment secrets, emails, or QR payloads.
 */
export function logServerEvent(
  level: LogLevel,
  event: string,
  context?: Record<string, unknown>,
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(context ? (redactValue(context) as Record<string, unknown>) : {}),
  };

  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else if (process.env.NODE_ENV !== "test") {
    console.info(line);
  }
}
