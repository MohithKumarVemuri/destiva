import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const MAX_POSTER_BYTES = 4 * 1024 * 1024; // 4 MB

export type AllowedImageFormat = {
  ext: "jpg" | "png" | "webp";
  mimeType: "image/jpeg" | "image/png" | "image/webp";
};

export class UploadValidationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "UploadValidationError";
    this.statusCode = statusCode;
  }
}

/**
 * Inspects file magic bytes to verify genuine JPEG, PNG, or WebP images.
 */
export function detectImageFormat(buffer: Buffer): AllowedImageFormat | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mimeType: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mimeType: "image/png" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mimeType: "image/webp" };
  }

  return null;
}

export function getPosterUploadDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  const base = configured
    ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured)
    : path.join(/*turbopackIgnore: true*/ process.cwd(), "uploads");
  return path.join(base, "posters");
}

export async function validateAndReadPoster(file: {
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}): Promise<{ buffer: Buffer; detected: AllowedImageFormat }> {
  if (file.size <= 0) {
    throw new UploadValidationError("Uploaded file is empty.", 400);
  }
  if (file.size > MAX_POSTER_BYTES) {
    throw new UploadValidationError(
      "Poster image must be 4 MB or smaller.",
      413,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > MAX_POSTER_BYTES) {
    throw new UploadValidationError(
      "Poster image must be 4 MB or smaller.",
      413,
    );
  }

  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new UploadValidationError(
      "Unsupported file type. Upload a valid JPG, PNG, or WebP image.",
      400,
    );
  }

  return { buffer, detected };
}

export async function saveUploadedPoster(file: {
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}): Promise<{ filename: string; url: string; mimeType: string; size: number }> {
  const { buffer, detected } = await validateAndReadPoster(file);

  const dir = getPosterUploadDir();
  await fs.mkdir(dir, { recursive: true });

  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  const fullPath = path.join(dir, filename);
  await fs.writeFile(fullPath, buffer);

  return {
    filename,
    url: `/api/uploads/posters/${filename}`,
    mimeType: detected.mimeType,
    size: buffer.length,
  };
}

const SAFE_FILENAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export async function readUploadedPoster(
  filename: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!SAFE_FILENAME_REGEX.test(filename)) {
    return null;
  }

  const fullPath = path.join(getPosterUploadDir(), filename);
  try {
    const buffer = await fs.readFile(fullPath);
    const detected = detectImageFormat(buffer);
    if (!detected) {
      return null;
    }
    return { buffer, mimeType: detected.mimeType };
  } catch {
    return null;
  }
}
