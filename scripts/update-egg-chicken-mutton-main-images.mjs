import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const apply = process.argv.includes("--apply");
const categoryName = "Egg, Chicken & Mutton Main Course";
const targets = [
  ["Egg Curry", "egg-curry"], ["Egg Masala", "egg-masala"], ["Omelette Egg Curry", "omelette-egg-curry"], ["Egg Do Pyaza", "egg-do-pyaza"], ["Egg Bhurji", "egg-bhurji"],
  ["Chicken Curry", "chicken-curry"], ["Chicken Masala", "chicken-masala"], ["Chicken Kadhai", "chicken-kadhai"], ["Chicken Handi", "chicken-handi"], ["Chicken Tikka Masala", "chicken-tikka-masala"], ["Chicken Do Pyaza", "chicken-do-pyaza"], ["Chicken Bharta", "chicken-bharta"], ["Chicken Dehati", "chicken-dehati"], ["Chicken Kalimirch", "chicken-kalimirch"], ["Chicken Yestu", "chicken-yestu"], ["Chicken Lababdar", "chicken-lababdar"], ["Chicken Kassa", "chicken-kassa"], ["Butter Chicken", "butter-chicken"], ["Patiala Chicken", "patiala-chicken"], ["Karachi Chicken", "karachi-chicken"], ["Punjabi Chicken", "punjabi-chicken"], ["Murgh Musallam (Full)", "murgh-musallam-full"],
  ["Mutton Curry", "mutton-curry"], ["Mutton Kassa", "mutton-kassa"], ["Mutton Handi", "mutton-handi"], ["Mutton Do Pyaza", "mutton-do-pyaza"], ["Mutton Rogan Josh", "mutton-rogan-josh"], ["Mutton Dehati", "mutton-dehati"], ["Mutton Yestu", "mutton-yestu"], ["Mutton Kadhai", "mutton-kadhai"], ["Karachi Mutton / Mass", "karachi-mutton-mass"], ["Bhuna Meat (Mutton)", "bhuna-meat-mutton"], ["Bhuna Meat (Chicken)", "bhuna-meat-chicken"],
].map(([name, slug]) => ({ name, fileName: `${slug}.png`, publicId: `egg-chicken-mutton-main/${slug}` }));

const requiredEnv = ["MONGODB_URI", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = requiredEnv.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
const assetDirectory = path.resolve(process.cwd(), "public", "food", "generated");
for (const target of targets) if (!fs.existsSync(path.join(assetDirectory, target.fileName))) throw new Error(`Missing asset: ${target.fileName}`);

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
const configuredRoot = process.env.CLOUDINARY_FOLDER?.trim().replace(/^\/+|\/+$/g, "");
const folder = [configuredRoot, "menu", "generated"].filter(Boolean).join("/");

async function uploadImage(target) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signatureValues = { folder, overwrite: "true", public_id: target.publicId, timestamp };
  const signature = createHash("sha1").update(Object.entries(signatureValues).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&") + apiSecret).digest("hex");
  const formData = new FormData();
  formData.append("file", new Blob([fs.readFileSync(path.join(assetDirectory, target.fileName))], { type: "image/png" }), target.fileName);
  formData.append("api_key", apiKey); formData.append("timestamp", timestamp); formData.append("folder", folder); formData.append("public_id", target.publicId); formData.append("overwrite", "true"); formData.append("signature", signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: formData });
  const data = await response.json();
  if (!response.ok || !data.secure_url) throw new Error(`Cloudinary upload failed for ${target.name}: ${data.error?.message || "unknown error"}`);
  return data.secure_url;
}

const client = new MongoClient(process.env.MONGODB_URI);
try {
  await client.connect();
  const db = client.db(dbName);
  const [category, items] = await Promise.all([
    db.collection("categories").findOne({ name: categoryName }),
    db.collection("items").find({ name: { $in: targets.map((target) => target.name) } }).project({ _id: 0, id: 1, name: 1, category_id: 1 }).toArray(),
  ]);
  if (!category) throw new Error(`Category '${categoryName}' was not found.`);
  const itemsByName = new Map(items.map((item) => [item.name, item]));
  if (itemsByName.size !== targets.length || items.length !== targets.length) throw new Error("Expected exactly one item for every requested dish; no changes were made.");
  for (const target of targets) if (itemsByName.get(target.name)?.category_id !== category.id) throw new Error(`Unexpected category for ${target.name}; no changes were made.`);
  if (!apply) { console.log(JSON.stringify({ dryRun: true, matched: items.length, category: categoryName }, null, 2)); process.exit(0); }
  const imageUrls = await Promise.all(targets.map(async (target) => [target.name, await uploadImage(target)]));
  const result = await db.collection("items").bulkWrite(imageUrls.map(([name, imageUrl]) => ({ updateOne: { filter: { name, category_id: category.id }, update: { $set: { image_url: imageUrl, updated_at: new Date().toISOString() } } } })));
  const updated = await db.collection("items").find({ name: { $in: targets.map((target) => target.name) }, category_id: category.id }).project({ _id: 0, name: 1, image_url: 1 }).toArray();
  if (updated.length !== targets.length || updated.some((item) => !item.image_url?.startsWith("https://res.cloudinary.com/"))) throw new Error("Database verification failed after the update.");
  console.log(JSON.stringify({ matched: items.length, modified: result.modifiedCount, verified: updated.length }, null, 2));
} finally { await client.close(); }
