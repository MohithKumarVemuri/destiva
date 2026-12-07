import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/config/env";

export class PaymentError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "PAYMENT_ERROR") {
    super(message);
    this.name = "PaymentError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export type ActiveGatewayMode = "sandbox" | "razorpay_test";

export interface GatewayRuntimeConfig {
  mode: ActiveGatewayMode;
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  platformFeeBps: number;
  taxOnFeeBps: number;
  checkoutHoldMinutes: number;
}

export interface CheckoutPricingBreakdown {
  unitPriceInr: number;
  quantity: number;
  baseAmountInr: number;
  platformFeeInr: number;
  taxInr: number;
  discountInr: number;
  totalAmountInr: number;
  amountPaise: number;
  platformFeeBps: number;
  taxOnFeeBps: number;
}

function deriveDevSandboxSecret(seed: string, purpose: string): string {
  return createHmac("sha256", seed).update(`destiva:${purpose}`).digest("hex");
}

export function getGatewayRuntimeConfig(): GatewayRuntimeConfig {
  const env = getServerEnv();

  if (env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") && !env.PAYMENT_ALLOW_LIVE_MODE) {
    throw new PaymentError(
      "Live Razorpay keys are strictly disabled in sandbox builds.",
      500,
      "LIVE_PAYMENTS_BLOCKED",
    );
  }

  if (env.PAYMENT_GATEWAY_MODE === "razorpay_test") {
    if (!env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") || !env.RAZORPAY_KEY_SECRET) {
      throw new PaymentError(
        "Razorpay sandbox mode requires RAZORPAY_KEY_ID (rzp_test_*) and RAZORPAY_KEY_SECRET.",
        500,
        "GATEWAY_CONFIG_MISSING",
      );
    }
    return {
      mode: "razorpay_test",
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET,
      webhookSecret:
        env.RAZORPAY_WEBHOOK_SECRET ||
        (env.NODE_ENV === "production"
          ? ""
          : deriveDevSandboxSecret(env.SESSION_SECRET, "webhook")),
      platformFeeBps: env.PAYMENT_PLATFORM_FEE_BPS,
      taxOnFeeBps: env.PAYMENT_TAX_ON_FEE_BPS,
      checkoutHoldMinutes: env.CHECKOUT_HOLD_MINUTES,
    };
  }

  if (
    env.NODE_ENV === "production" &&
    (!env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET)
  ) {
    throw new PaymentError(
      "Production environments require explicit gateway secrets.",
      500,
      "GATEWAY_CONFIG_MISSING",
    );
  }

  return {
    mode: "sandbox",
    keyId: env.RAZORPAY_KEY_ID || "rzp_test_destiva_sandbox",
    keySecret:
      env.RAZORPAY_KEY_SECRET ||
      deriveDevSandboxSecret(env.SESSION_SECRET, "checkout-key"),
    webhookSecret:
      env.RAZORPAY_WEBHOOK_SECRET ||
      deriveDevSandboxSecret(env.SESSION_SECRET, "webhook"),
    platformFeeBps: env.PAYMENT_PLATFORM_FEE_BPS,
    taxOnFeeBps: env.PAYMENT_TAX_ON_FEE_BPS,
    checkoutHoldMinutes: env.CHECKOUT_HOLD_MINUTES,
  };
}

/**
 * Authoritative server-side pricing calculation.
 * Never trusts client-submitted totals, fees, taxes, or discounts.
 */
export function calculateCheckoutPricing(params: {
  unitPriceInr: number;
  quantity: number;
}): CheckoutPricingBreakdown {
  const unitPrice = Math.max(0, Math.round(params.unitPriceInr));
  const qty = Math.max(1, Math.min(10, Math.round(params.quantity)));
  const config = getGatewayRuntimeConfig();

  const baseAmountInr = unitPrice * qty;
  const platformFeeInr =
    baseAmountInr > 0 && config.platformFeeBps > 0
      ? Math.round((baseAmountInr * config.platformFeeBps) / 10_000)
      : 0;
  const taxInr =
    platformFeeInr > 0 && config.taxOnFeeBps > 0
      ? Math.round((platformFeeInr * config.taxOnFeeBps) / 10_000)
      : 0;
  const discountInr = 0;
  const totalAmountInr = Math.max(0, baseAmountInr + platformFeeInr + taxInr - discountInr);

  return {
    unitPriceInr: unitPrice,
    quantity: qty,
    baseAmountInr,
    platformFeeInr,
    taxInr,
    discountInr,
    totalAmountInr,
    amountPaise: totalAmountInr * 100,
    platformFeeBps: config.platformFeeBps,
    taxOnFeeBps: config.taxOnFeeBps,
  };
}

export async function createGatewayOrder(params: {
  amountPaise: number;
  receiptNumber: string;
  bookingRef: string;
  eventId: string;
  userId: string;
}): Promise<{
  mode: ActiveGatewayMode;
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: "INR";
}> {
  if (params.amountPaise <= 0) {
    throw new PaymentError(
      "Cannot create a gateway payment order for a zero-value transaction.",
      400,
      "ZERO_AMOUNT_ORDER",
    );
  }

  const config = getGatewayRuntimeConfig();

  if (config.mode === "sandbox") {
    return {
      mode: "sandbox",
      keyId: config.keyId,
      orderId: `order_${randomBytes(9).toString("hex")}`,
      amountPaise: params.amountPaise,
      currency: "INR",
    };
  }

  const basicAuth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString(
    "base64",
  );
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: "INR",
      receipt: params.receiptNumber.slice(0, 40),
      notes: {
        bookingRef: params.bookingRef,
        eventId: params.eventId,
        userId: params.userId,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown gateway error");
    throw new PaymentError(
      `Unable to create Razorpay test order (${response.status}): ${errText.slice(0, 180)}`,
      502,
      "GATEWAY_ORDER_FAILED",
    );
  }

  const orderJson = (await response.json()) as { id?: string; amount?: number };
  if (!orderJson.id) {
    throw new PaymentError(
      "Razorpay test order response did not return an order identifier.",
      502,
      "GATEWAY_ORDER_INVALID",
    );
  }

  return {
    mode: "razorpay_test",
    keyId: config.keyId,
    orderId: orderJson.id,
    amountPaise: params.amountPaise,
    currency: "INR",
  };
}

export function signCheckoutSignature(orderId: string, paymentId: string): string {
  const config = getGatewayRuntimeConfig();
  return createHmac("sha256", config.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function timingSafeHexEquals(expectedHex: string, actualHex: string): boolean {
  const normalizedExpected = expectedHex.trim().toLowerCase();
  const normalizedActual = actualHex.trim().toLowerCase();
  if (
    normalizedExpected.length === 0 ||
    normalizedExpected.length !== normalizedActual.length
  ) {
    return false;
  }
  const a = Buffer.from(normalizedExpected, "utf8");
  const b = Buffer.from(normalizedActual, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const expected = signCheckoutSignature(params.orderId, params.paymentId);
  return timingSafeHexEquals(expected, params.signature);
}

export function signWebhookPayload(rawBody: string): string {
  const config = getGatewayRuntimeConfig();
  if (!config.webhookSecret) {
    throw new PaymentError(
      "RAZORPAY_WEBHOOK_SECRET is not configured.",
      500,
      "WEBHOOK_SECRET_MISSING",
    );
  }
  return createHmac("sha256", config.webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");
}

export function verifyWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | null;
}): boolean {
  if (!params.signatureHeader) return false;
  const expected = signWebhookPayload(params.rawBody);
  return timingSafeHexEquals(expected, params.signatureHeader);
}

export async function createGatewayRefund(params: {
  gatewayPaymentId: string;
  amountPaise: number;
  idempotencyKey: string;
  reason: string;
}): Promise<{
  gatewayRefundId: string;
  status: "processing";
  rawStatus: string;
  summary: string;
}> {
  const config = getGatewayRuntimeConfig();

  if (config.mode === "sandbox") {
    const gatewayRefundId = `rfnd_${randomBytes(9).toString("hex")}`;
    return {
      gatewayRefundId,
      status: "processing",
      rawStatus: "pending",
      summary: `Sandbox refund ${gatewayRefundId} queued for ${params.amountPaise} paise`,
    };
  }

  const basicAuth = Buffer.from(`${config.keyId}:${config.keySecret}`).toString(
    "base64",
  );
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.gatewayPaymentId)}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: params.amountPaise,
        speed: "normal",
        receipt: params.idempotencyKey.slice(0, 40),
        notes: {
          reason: params.reason.slice(0, 180),
        },
      }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "Unknown refund error");
    throw new PaymentError(
      `Gateway refund request failed (${response.status}): ${errText.slice(0, 180)}`,
      502,
      "GATEWAY_REFUND_FAILED",
    );
  }

  const refundJson = (await response.json()) as { id?: string; status?: string };
  if (!refundJson.id) {
    throw new PaymentError(
      "Gateway refund response missing refund ID.",
      502,
      "GATEWAY_REFUND_INVALID",
    );
  }

  return {
    gatewayRefundId: refundJson.id,
    status: "processing",
    rawStatus: refundJson.status || "pending",
    summary: `Razorpay test refund ${refundJson.id} (${refundJson.status || "pending"})`,
  };
}
