import { createHash } from "node:crypto";

function getConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
  return { cloudName, apiKey, apiSecret };
}

export async function uploadToCloudinary(file: File, resourceType: "image" | "raw", folder: string) {
  const { cloudName, apiKey, apiSecret } = getConfig();
  const configuredRoot = process.env.CLOUDINARY_FOLDER?.trim().replace(/^\/+|\/+$/g, "");
  const uploadFolder = [configuredRoot, folder].filter(Boolean).join("/");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const paramsToSign = resourceType === "image"
    ? `folder=${uploadFolder}&format=webp&timestamp=${timestamp}${apiSecret}`
    : `folder=${uploadFolder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash("sha1").update(paramsToSign).digest("hex");
  const body = new FormData();
  body.append("file", new Blob([await file.arrayBuffer()], { type: file.type || "application/octet-stream" }));
  body.append("api_key", apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", uploadFolder);
  if (resourceType === "image") body.append("format", "webp");
  body.append("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, { method: "POST", body });
  const data = await response.json() as { secure_url?: string; public_id?: string; error?: { message?: string } };
  if (!response.ok || !data.secure_url) throw new Error(data.error?.message || "Cloudinary upload failed");
  return { url: data.secure_url, public_id: data.public_id };
}
