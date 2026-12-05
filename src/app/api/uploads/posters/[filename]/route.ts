import { connection, NextRequest, NextResponse } from "next/server";
import { readUploadedPoster } from "@/server/modules/storage/local";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> },
) {
  await connection();
  const { filename } = await context.params;

  const file = await readUploadedPoster(filename);
  if (!file) {
    return NextResponse.json({ error: "Poster not found." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
