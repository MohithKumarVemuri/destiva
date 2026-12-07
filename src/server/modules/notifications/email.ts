import { logServerEvent } from "@/server/modules/observability/logger";

export interface EmailDispatchPayload {
  toEmail: string;
  subject: string;
  text: string;
}

const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [250, 750] as const;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sends transactional booking emails only if a supported provider env config is present.
 * Uses bounded retries on transient 429/5xx/network failures and redacted structured logging.
 */
export async function dispatchBookingEmailIfConfigured(
  payload: EmailDispatchPayload,
): Promise<{ sent: boolean; provider: "resend" | "none"; attempts: number }> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.EMAIL_FROM?.trim();

  if (!resendApiKey || !fromEmail) {
    return { sent: false, provider: "none", attempts: 0 };
  }

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [payload.toEmail],
          subject: payload.subject,
          text: payload.text,
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        return { sent: true, provider: "resend", attempts: attempt };
      }

      const retryable = res.status === 429 || res.status >= 500;
      logServerEvent("warn", "email.dispatch.http_error", {
        status: res.status,
        attempt,
        retryable,
      });

      if (!retryable || attempt === MAX_ATTEMPTS) {
        return { sent: false, provider: "resend", attempts: attempt };
      }
    } catch (error) {
      logServerEvent("warn", "email.dispatch.network_error", {
        attempt,
        error,
      });
      if (attempt === MAX_ATTEMPTS) {
        return { sent: false, provider: "resend", attempts: attempt };
      }
    }

    await wait(BACKOFF_MS[attempt - 1] ?? 500);
  }

  return { sent: false, provider: "resend", attempts: MAX_ATTEMPTS };
}
