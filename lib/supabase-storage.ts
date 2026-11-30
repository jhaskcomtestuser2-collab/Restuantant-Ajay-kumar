import { randomUUID } from "node:crypto";
import path from "node:path";

const MAX_IMAGE_WIDTH = 800;
const WEBP_QUALITY = 78;

function getConfig() {
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim();
  if (!supabaseUrl || !serviceKey || !bucket) {
    throw new Error(
      "Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET.",
    );
  }
  return { supabaseUrl, serviceKey, bucket };
}

function authHeaders(serviceKey: string) {
  return {
    Authorization: `Bearer ${serviceKey}`,
    apikey: serviceKey,
  };
}

function sanitizeBaseName(filename: string) {
  const stem = path.basename(filename, path.extname(filename));
  const cleaned = stem.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned || "upload";
}

async function compressToWebp(input: Buffer, sourceContentType: string): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const compressed = await sharp(input, { animated: true })
    .rotate()
    .resize({ width: MAX_IMAGE_WIDTH, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 5 })
    .toBuffer();

  if (sourceContentType === "image/webp" && compressed.length >= input.length) {
    return input;
  }
  return compressed;
}

async function ensurePublicBucket(supabaseUrl: string, serviceKey: string, bucket: string) {
  const check = await fetch(`${supabaseUrl}/storage/v1/bucket/${bucket}`, {
    headers: authHeaders(serviceKey),
  });
  if (check.ok) return;

  const create = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...authHeaders(serviceKey), "Content-Type": "application/json" },
    body: JSON.stringify({ id: bucket, name: bucket, public: true }),
  });
  if (!create.ok && create.status !== 409) {
    throw new Error(`Could not create Supabase bucket "${bucket}": ${await create.text()}`);
  }
}

export async function uploadToSupabaseStorage(
  file: File,
  kind: "image" | "raw",
  folder: "menu" | "invoices",
) {
  const { supabaseUrl, serviceKey, bucket } = getConfig();
  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const baseName = sanitizeBaseName(file.name || "file");
  const uniqueSuffix = `${Date.now()}-${randomUUID().slice(0, 8)}`;

  let body: Buffer = rawBuffer;
  let contentType = file.type || "application/octet-stream";
  let key: string;

  if (kind === "image") {
    body = await compressToWebp(rawBuffer, contentType);
    contentType = "image/webp";
    key = `image/restaurant/${folder}/${baseName}-${uniqueSuffix}.webp`;
  } else {
    const ext = path.extname(file.name || "").replace(/^\./, "").toLowerCase() || (contentType === "application/pdf" ? "pdf" : "html");
    key = `raw/${folder}/${baseName}-${uniqueSuffix}.${ext}`;
  }

  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const uploadUrl = `${supabaseUrl}/storage/v1/object/${bucket}/${encodedKey}`;
  const doUpload = () =>
    fetch(uploadUrl, {
      method: "POST",
      headers: {
        ...authHeaders(serviceKey),
        "Content-Type": contentType,
        "x-upsert": "true",
        "Cache-Control": "max-age=31536000",
      },
      body: new Uint8Array(body),
    });

  let response = await doUpload();
  if (!response.ok && response.status === 404) {
    await ensurePublicBucket(supabaseUrl, serviceKey, bucket);
    response = await doUpload();
  }
  if (!response.ok) {
    throw new Error(`Supabase upload failed (${response.status}): ${await response.text()}`);
  }

  return {
    url: `${supabaseUrl}/storage/v1/object/public/${bucket}/${encodedKey}`,
    key,
  };
}
