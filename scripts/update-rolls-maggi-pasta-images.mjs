import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

for (const file of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), file);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const apply = process.argv.includes("--apply");
const categoryName = "Rolls, Maggi, Pasta & Light Bites";
const targets = [
  ["Egg Maggi Masala", "egg-maggi-masala"],
  ["Cheese Butter Maggi Masala", "cheese-butter-maggi-masala"],
  ["Chicken Maggi Masala", "chicken-maggi-masala"],
  ["Cheese Butter Egg Maggi Masala", "cheese-butter-egg-maggi-masala"],
  ["Cheese Butter Chicken Maggi Masala", "cheese-butter-chicken-maggi-masala"],
  ["Pasta Veg", "pasta-veg"],
  ["Pasta Non-Veg", "pasta-non-veg"],
  ["Alfredo White Sauce Pasta", "alfredo-white-sauce-pasta"],
  ["Onion Salad", "onion-salad"],
  ["Green Salad", "green-salad"],
].map(([name, slug]) => ({ name, fileName: `${slug}.png`, publicId: `rolls-maggi-pasta/${slug}` }));

const required = ["MONGODB_URI", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);

const assetDirectory = path.resolve(process.cwd(), "public", "food", "generated");
for (const target of targets) {
  if (!fs.existsSync(path.join(assetDirectory, target.fileName))) throw new Error(`Missing asset: ${target.fileName}`);
}

const root = process.env.CLOUDINARY_FOLDER?.trim().replace(/^\/+|\/+$/g, "");
const folder = [root, "menu", "generated"].filter(Boolean).join("/");

async function upload(target) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const values = { folder, overwrite: "true", public_id: target.publicId, timestamp };
  const signature = createHash("sha1")
    .update(Object.entries(values).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&") + process.env.CLOUDINARY_API_SECRET)
    .digest("hex");
  const form = new FormData();
  form.append("file", new Blob([fs.readFileSync(path.join(assetDirectory, target.fileName))], { type: "image/png" }), target.fileName);
  form.append("api_key", process.env.CLOUDINARY_API_KEY);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("public_id", target.publicId);
  form.append("overwrite", "true");
  form.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: form });
  const data = await response.json();
  if (!response.ok || !data.secure_url) throw new Error(`Cloudinary upload failed for ${target.name}: ${data.error?.message || "unknown error"}`);
  return data.secure_url;
}

const client = new MongoClient(process.env.MONGODB_URI);
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "restaurant_qr");
  const [category, items] = await Promise.all([
    db.collection("categories").findOne({ name: categoryName }),
    db.collection("items").find({ name: { $in: targets.map((target) => target.name) } }).project({ _id: 0, name: 1, category_id: 1 }).toArray(),
  ]);
  if (!category) throw new Error(`Category '${categoryName}' was not found.`);
  const byName = new Map(items.map((item) => [item.name, item]));
  if (byName.size !== targets.length || items.length !== targets.length) throw new Error("Expected exactly one item for every requested dish; no changes were made.");
  for (const target of targets) {
    if (byName.get(target.name)?.category_id !== category.id) throw new Error(`Unexpected category for ${target.name}; no changes were made.`);
  }
  if (!apply) {
    console.log(JSON.stringify({ dryRun: true, matched: items.length, category: categoryName }, null, 2));
    process.exit(0);
  }

  const urls = await Promise.all(targets.map(async (target) => [target.name, await upload(target)]));
  const result = await db.collection("items").bulkWrite(
    urls.map(([name, imageUrl]) => ({
      updateOne: { filter: { name, category_id: category.id }, update: { $set: { image_url: imageUrl, updated_at: new Date().toISOString() } } },
    })),
  );
  const updated = await db.collection("items").find({ name: { $in: targets.map((target) => target.name) }, category_id: category.id }).project({ _id: 0, name: 1, image_url: 1 }).toArray();
  if (updated.length !== targets.length || updated.some((item) => !item.image_url?.startsWith("https://res.cloudinary.com/"))) throw new Error("Database verification failed after the update.");
  console.log(JSON.stringify({ matched: items.length, modified: result.modifiedCount, verified: updated.length }, null, 2));
} finally {
  await client.close();
}
