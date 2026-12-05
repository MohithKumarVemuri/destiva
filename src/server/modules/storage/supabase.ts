import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/config/env";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import {
  type AllowedImageFormat,
  UploadValidationError,
} from "./local";

export async function uploadPosterToSupabaseStorage(
  buffer: Buffer,
  detected: AllowedImageFormat,
): Promise<{ filename: string; url: string; mimeType: string; size: number }> {
  const publicConfig = getSupabasePublicConfig();
  const env = getServerEnv();
  const secretKey =
    env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!publicConfig || !secretKey) {
    throw new UploadValidationError(
      "Supabase Storage requires NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_SECRET_KEY.",
      500,
    );
  }

  const bucket = env.SUPABASE_STORAGE_BUCKET || "posters";
  const filename = `${crypto.randomUUID()}.${detected.ext}`;

  const supabase = createClient(publicConfig.url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { error } = await supabase.storage
    .from(bucket)
    .upload(filename, buffer, {
      contentType: detected.mimeType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    throw new UploadValidationError(
      `Failed to upload poster to storage: ${error.message}`,
      502,
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(filename);

  return {
    filename,
    url: publicUrlData.publicUrl,
    mimeType: detected.mimeType,
    size: buffer.length,
  };
}
