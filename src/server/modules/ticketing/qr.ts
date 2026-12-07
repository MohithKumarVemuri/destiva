import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import QRCode from "qrcode";
import { getServerEnv } from "@/config/env";

const TOKEN_PREFIX = "DSTV1.";
const SAFE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateReferenceCode(
  prefix: "BK" | "TK" | "RCT" | "RF" | "RZP",
): string {
  const bytes = randomBytes(8);
  let body = "";
  for (let i = 0; i < 8; i++) {
    body += SAFE_ALPHABET[bytes[i]! % SAFE_ALPHABET.length];
  }
  return `DST-${prefix}-${body}`;
}

/**
 * Generates an opaque bearer ticket token with zero personal information.
 */
export function generateOpaqueTicketToken(): string {
  return `${TOKEN_PREFIX}${randomBytes(24).toString("base64url")}`;
}

export function hashTicketToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}

function deriveAesKey(): Buffer {
  const secret = getServerEnv().SESSION_SECRET;
  return createHash("sha256")
    .update(`destiva:ticket-token:${secret}`)
    .digest();
}

export function encryptTicketToken(token: string): string {
  const iv = randomBytes(12);
  const key = deriveAesKey();
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptTicketToken(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted ticket token.");
  }
  const [ivB64, tagB64, dataB64] = parts as [string, string, string];
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");

  const key = deriveAesKey();
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Generates a crisp programmatic SVG QR code with strict high-contrast
 * dark foreground (#101317) on solid white quiet-zone background (#FFFFFF).
 */
export async function renderQrSvg(token: string): Promise<string> {
  return QRCode.toString(token, {
    type: "svg",
    errorCorrectionLevel: "H",
    margin: 4,
    width: 220,
    color: {
      dark: "#101317",
      light: "#FFFFFF",
    },
  });
}

/**
 * Generates a high-resolution PNG data URL for export/download and canvas verification.
 */
export async function renderQrPngDataUrl(token: string): Promise<string> {
  return QRCode.toDataURL(token, {
    errorCorrectionLevel: "H",
    margin: 4,
    width: 360,
    color: {
      dark: "#101317",
      light: "#FFFFFF",
    },
  });
}
