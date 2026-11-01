import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const targets = [
  ["Chicken Chilli", "chicken-chilli.png"],
  ["Chicken Manchurian", "chicken-manchurian.png"],
  ["Dry Chicken Lollipop (6 pcs)", "dry-chicken-lollipop.png"],
  ["Chicken Chilli Schezwan", "chicken-chilli-schezwan.png"],
  ["Dry Crispy Chicken Wings (6 pcs)", "dry-crispy-chicken-wings.png"],
  ["Dry Schezwan Chicken Lollipop (6 pcs)", "dry-schezwan-chicken-lollipop.png"],
].map(([name, fileName]) => ({
  name,
  fileName,
  publicId: `non-veg-chinese-starters/${fileName.replace(/\.png$/, "")}`,
}));

const requiredEnv = ["MONGODB_URI", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = requiredEnv.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);

const assetDirectory = path.resolve(process.cwd(), "public", "food", "generated");
for (const target of targets) {
  if (!fs.existsSync(path.join(assetDirectory, target.fileName))) throw new Error(`Missing generated asset: ${target.fileName}`);
}

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
const configuredRoot = process.env.CLOUDINARY_FOLDER?.trim().replace(/^\/+|\/+$/g, "");
const folder = [configuredRoot, "menu", "generated"].filter(Boolean).join("/");

async function uploadImage(target) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signatureValues = { folder, overwrite: "true", public_id: target.publicId, timestamp };
  const signature = createHash("sha1")
    .update(Object.entries(signatureValues).sort(([left], [right]) => left.localeCompare(right)).map(([key, value]) => `${key}=${value}`).join("&") + apiSecret)
    .digest("hex");
  const imagePath = path.join(assetDirectory, target.fileName);
  const formData = new FormData();
  formData.append("file", new Blob([fs.readFileSync(imagePath)], { type: "image/png" }), target.fileName);
  formData.append("api_key", apiKey);
  formData.append("timestamp", timestamp);
  formData.append("folder", folder);
  formData.append("public_id", target.publicId);
  formData.append("overwrite", "true");
  formData.append("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: formData });
  const data = await response.json();
  if (!response.ok || !data.secure_url) throw new Error(`Cloudinary upload failed for ${target.name}: ${data.error?.message || "unknown error"}`);
  return data.secure_url;
}

const client = new MongoClient(process.env.MONGODB_URI);
try {
  await client.connect();
  const db = client.db(dbName);
  const [category, matchedItems] = await Promise.all([
    db.collection("categories").findOne({ name: "Non-Veg Chinese Starters" }),
    db.collection("items").find({ name: { $in: targets.map(({ name }) => name) } }).project({ _id: 0, id: 1, name: 1, category_id: 1 }).toArray(),
  ]);
  if (!category) throw new Error("Category 'Non-Veg Chinese Starters' was not found.");
  const itemsByName = new Map(matchedItems.map((item) => [item.name, item]));
  if (itemsByName.size !== targets.length || matchedItems.length !== targets.length) throw new Error("Expected exactly one database item for each requested dish; no changes were made.");
  for (const target of targets) {
    const item = itemsByName.get(target.name);
    if (!item || item.category_id !== category.id) throw new Error(`Unexpected category for ${target.name}; no changes were made.`);
  }

  const imageUrls = await Promise.all(targets.map(async (target) => [target.name, await uploadImage(target)]));
  const result = await db.collection("items").bulkWrite(imageUrls.map(([name, imageUrl]) => ({
    updateOne: { filter: { name, category_id: category.id }, update: { $set: { image_url: imageUrl } } },
  })));
  const updated = await db.collection("items").find({ name: { $in: targets.map(({ name }) => name) }, category_id: category.id }).project({ _id: 0, name: 1, image_url: 1 }).toArray();
  if (updated.length !== targets.length || updated.some((item) => !item.image_url?.startsWith("https://res.cloudinary.com/"))) throw new Error("Database verification failed after the update.");
  console.log(JSON.stringify({ matched: matchedItems.length, modified: result.modifiedCount, verified: updated.sort((a, b) => a.name.localeCompare(b.name)) }, null, 2));
} finally {
  await client.close();
}
