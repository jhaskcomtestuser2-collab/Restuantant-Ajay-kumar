import fs from "node:fs";
import { createHash } from "node:crypto";

for (const file of [".env.local", ".env"]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}
for (const name of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) {
  if (!process.env[name]) throw new Error(`Missing ${name}`);
}
const folder = [process.env.CLOUDINARY_FOLDER?.replace(/^\/+|\/+$/g, ""), "homepage-events"].filter(Boolean).join("/");
const result = {};
for (const filename of fs.readdirSync("public/events").filter((name) => name.endsWith(".webp"))) {
  const params = { folder, public_id: filename.replace(/\.webp$/, ""), timestamp: String(Math.floor(Date.now() / 1000)) };
  const signature = createHash("sha1").update(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&") + process.env.CLOUDINARY_API_SECRET).digest("hex");
  const form = new FormData();
  form.append("file", new Blob([fs.readFileSync(`public/events/${filename}`)], { type: "image/webp" }), filename);
  for (const [key, value] of Object.entries({ ...params, api_key: process.env.CLOUDINARY_API_KEY, signature })) form.append(key, value);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: form });
  const data = await response.json();
  if (!response.ok || !data.secure_url) throw new Error(`Upload failed: ${filename}: ${data.error?.message || response.status}`);
  result[filename.replace(/\.webp$/, "")] = data.secure_url;
  console.log(`Uploaded ${filename}`);
}
fs.writeFileSync("public/events/cloudinary.json", JSON.stringify(result, null, 2) + "\n");
console.log(`Verified ${Object.keys(result).length} uploaded images.`);
