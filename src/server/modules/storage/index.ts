import { getServerEnv } from "@/config/env";
import {
  saveUploadedPoster,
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

  return saveUploadedPoster(file);
}
