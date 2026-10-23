import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const ARTIFACT_DIR = process.env.RESTAURANT_ASSET_DIR || path.join(process.cwd(), "public", "assets");

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const sanitizedFilename = path.basename(filename);
    const filePath = path.join(/*turbopackIgnore: true*/ ARTIFACT_DIR, sanitizedFilename);

    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(/*turbopackIgnore: true*/ filePath);
    const ext = path.extname(sanitizedFilename).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
      ".gif": "image/gif",
      ".pdf": "application/pdf",
      ".avif": "image/avif",
    };
    const contentType = mimeMap[ext] || "application/octet-stream";

    return new Response(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load asset";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
