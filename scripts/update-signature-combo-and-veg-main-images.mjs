import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const apply = process.argv.includes("--apply");
const targets = [
  ["Fried Rice with Manchurian", "Signature Combos", "fried-rice-with-manchurian.png"],
  ["Fried Rice with Paneer Chilli", "Signature Combos", "fried-rice-with-paneer-chilli.png"],
  ["Kadhai Paneer with 1 Butter Naan", "Signature Combos", "kadhai-paneer-with-1-butter-naan.png"],
  ["Mushroom Masala with 1 Butter Naan", "Signature Combos", "mushroom-masala-with-1-butter-naan.png"],
  ["Fried Rice with Chicken Chilli", "Signature Combos", "fried-rice-with-chicken-chilli.png"],
  ["Fish Chilli with 1 Butter Naan", "Signature Combos", "fish-chilli-with-1-butter-naan.png"],
  ["Noodles with Chicken Chilli", "Signature Combos", "noodles-with-chicken-chilli.png"],
  ["Kadhai Chicken with 1 Butter Naan", "Signature Combos", "kadhai-chicken-with-1-butter-naan.png"],
  ["Mix Veg", "Veg Main Course & Dal", "mix-veg.png"],
  ["Shahi Paneer", "Veg Main Course & Dal", "shahi-paneer.png"],
  ["Veg Kadhai", "Veg Main Course & Dal", "veg-kadhai.png"],
  ["Paneer Bhurji", "Veg Main Course & Dal", "paneer-bhurji.png"],
  ["Paneer Handi", "Veg Main Course & Dal", "paneer-handi.png"],
  ["Paneer Kadhai", "Veg Main Course & Dal", "paneer-kadhai.png"],
  ["Mutter Paneer", "Veg Main Course & Dal", "mutter-paneer.png"],
  ["Paneer Makhani", "Veg Main Course & Dal", "paneer-makhani.png"],
  ["Paneer Butter Masala", "Veg Main Course & Dal", "paneer-butter-masala.png"],
  ["Paneer Mushroom Masala", "Veg Main Course & Dal", "paneer-mushroom-masala.png"],
  ["Mushroom Kadhai", "Veg Main Course & Dal", "mushroom-kadhai.png"],
  ["Mushroom Masala", "Veg Main Course & Dal", "mushroom-masala.png"],
  ["Mutter Mushroom", "Veg Main Course & Dal", "mutter-mushroom.png"],
  ["Mushroom Do Pyaza", "Veg Main Course & Dal", "mushroom-do-pyaza.png"],
  ["Mushroom Butter Masala", "Veg Main Course & Dal", "mushroom-butter-masala.png"],
  ["Paneer Kaleji", "Veg Main Course & Dal", "paneer-kaleji.png"],
  ["Veg Jalfrezi", "Veg Main Course & Dal", "veg-jalfrezi.png"],
  ["Bhindi Masala", "Veg Main Course & Dal", "bhindi-masala.png"],
  ["Bhindi Maggi Masala", "Veg Main Course & Dal", "bhindi-maggi-masala.png"],
  ["Gobi Manchurian", "Veg Main Course & Dal", "gobi-manchurian.png"],
  ["Paneer Patiala", "Veg Main Course & Dal", "paneer-patiala.png"],
  ["Mushroom Handi", "Veg Main Course & Dal", "mushroom-handi.png"],
  ["Hara Bhara Bhujia", "Veg Main Course & Dal", "hara-bhara-bhujia.png"],
  ["Dal Fry", "Veg Main Course & Dal", "dal-fry.png"],
  ["Dal Tadka", "Veg Main Course & Dal", "dal-tadka.png"],
  ["Dal Makhani", "Veg Main Course & Dal", "dal-makhani.png"],
  ["Makhana Dal", "Veg Main Course & Dal", "makhana-dal.png"],
  ["Yellow Dal", "Veg Main Course & Dal", "yellow-dal.png"],
].map(([name, categoryName, fileName]) => ({ name, categoryName, fileName, publicId: `menu/${categoryName === "Signature Combos" ? "signature-combos" : "veg-main-course-dal"}/${fileName.replace(/\.png$/, "")}` }));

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
  const [categories, items] = await Promise.all([
    db.collection("categories").find({ name: { $in: [...new Set(targets.map((target) => target.categoryName))] } }).toArray(),
    db.collection("items").find({ name: { $in: targets.map((target) => target.name) } }).project({ _id: 0, id: 1, name: 1, category_id: 1 }).toArray(),
  ]);
  const categoryIds = new Map(categories.map((category) => [category.name, category.id]));
  if (categoryIds.size !== 2) throw new Error("Expected both target categories; no changes were made.");
  const itemsByName = new Map(items.map((item) => [item.name, item]));
  if (itemsByName.size !== targets.length || items.length !== targets.length) throw new Error("Expected exactly one item for every requested dish; no changes were made.");
  for (const target of targets) if (itemsByName.get(target.name)?.category_id !== categoryIds.get(target.categoryName)) throw new Error(`Unexpected category for ${target.name}; no changes were made.`);
  if (!apply) {
    console.log(JSON.stringify({ dryRun: true, matched: items.length, categories: [...categoryIds.keys()] }, null, 2));
    process.exit(0);
  }
  const imageUrls = await Promise.all(targets.map(async (target) => [target, await uploadImage(target)]));
  const result = await db.collection("items").bulkWrite(imageUrls.map(([target, imageUrl]) => ({ updateOne: { filter: { name: target.name, category_id: categoryIds.get(target.categoryName) }, update: { $set: { image_url: imageUrl, updated_at: new Date().toISOString() } } } })));
  const updated = await db.collection("items").find({ name: { $in: targets.map((target) => target.name) } }).project({ _id: 0, name: 1, image_url: 1 }).toArray();
  if (updated.length !== targets.length || updated.some((item) => !item.image_url?.startsWith("https://res.cloudinary.com/"))) throw new Error("Database verification failed after the update.");
  console.log(JSON.stringify({ matched: items.length, modified: result.modifiedCount, verified: updated.length }, null, 2));
} finally {
  await client.close();
}
