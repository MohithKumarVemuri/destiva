import { getServerEnv } from "@/config/env";
import {
  saveUploadedPoster,
  UploadValidationError,
  validateAndReadPoster,
} from "./local";
import { uploadPosterToSupabaseStorage } from "./supabase";

export async function savePosterUpload(file: {
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}): Promise<{ filename: string; url: string; mimeType: string; size: number }> {
  const env = getServerEnv();
  if (env.STORAGE_DRIVER === "supabase") {
    const { buffer, detected } = await validateAndReadPoster(file);
    return uploadPosterToSupabaseStorage(buffer, detected);
  }

  if (process.env.VERCEL === "1" && env.NODE_ENV === "production") {
    throw new UploadValidationError(
      "Persistent poster uploads on Vercel require STORAGE_DRIVER='supabase' with SUPABASE_SECRET_KEY.",
      500,
    );
  }

  return saveUploadedPoster(file);
}
