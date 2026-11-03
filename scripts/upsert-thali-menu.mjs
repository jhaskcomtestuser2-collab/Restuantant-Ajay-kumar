import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

for (const file of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), file);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const apply = process.argv.includes("--apply");
const categoryName = "Thalis";
const dishes = [
  { name: "Z Regular Veg Thali", price: 169, vegetarian: true, file: "z-regular-veg-thali.png", description: "2 Tawa Roti, Dal Tadka, Seasonal Mix Veg, Steamed Rice, Salad and Pickle." },
  { name: "Z Special Veg Thali", price: 249, vegetarian: true, file: "z-special-veg-thali.png", description: "2 Tawa Roti, Paneer Butter Masala, Dal Makhani, Jeera Rice, Raita, Pickle and Gulab Jamun (1 pc)." },
  { name: "Z Regular Chicken Thali", price: 249, vegetarian: false, file: "z-regular-chicken-thali.png", description: "3 Tawa Roti, Chicken Curry (2 medium pieces), Steamed Rice, Dal Tadka, Salad and Pickle." },
  { name: "Z Special Chicken Thali", price: 299, vegetarian: false, file: "z-special-chicken-thali.png", description: "4 Tawa Roti, Chicken Masala (3 pieces), Dal Fry, Jeera Rice, Raita, Salad, Pickle and Gulab Jamun (1 pc)." },
  { name: "Z Egg Thali", price: 179, vegetarian: false, file: "z-egg-thali.png", description: "2 Tawa Roti, Egg Curry (2 eggs), Steamed Rice, Salad and Pickle." },
  { name: "Z Fish Thali", price: 249, vegetarian: false, file: "z-fish-thali.png", description: "Fish Curry (2 pieces), 2 Tawa Roti, Rice, Dal, Salad and Pickle." },
  { name: "Z Mutton Special Thali", price: 379, vegetarian: false, file: "z-mutton-special-thali.png", description: "Mutton Curry (2 pieces), 2 Tawa Roti, Rice, Dal, Salad and Pickle." },
];
const required = ["MONGODB_URI", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
const assetDirectory = path.resolve(process.cwd(), "public", "food", "generated");
for (const dish of dishes) if (!fs.existsSync(path.join(assetDirectory, dish.file))) throw new Error(`Missing asset: ${dish.file}`);
const root = process.env.CLOUDINARY_FOLDER?.trim().replace(/^\/+|\/+$/g, "");
const folder = [root, "menu", "generated"].filter(Boolean).join("/");

async function upload(dish) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const publicId = `thalis/${path.basename(dish.file, ".png")}`;
  const values = { folder, overwrite: "true", public_id: publicId, timestamp };
  const signature = createHash("sha1").update(Object.entries(values).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("&") + process.env.CLOUDINARY_API_SECRET).digest("hex");
  const form = new FormData();
  form.append("file", new Blob([fs.readFileSync(path.join(assetDirectory, dish.file))], { type: "image/png" }), dish.file);
  for (const [key, value] of Object.entries({ api_key: process.env.CLOUDINARY_API_KEY, timestamp, folder, public_id: publicId, overwrite: "true", signature })) form.append(key, value);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: form });
  const data = await response.json();
  if (!response.ok || !data.secure_url) throw new Error(`Cloudinary upload failed for ${dish.name}: ${data.error?.message || "unknown error"}`);
  return data.secure_url;
}

const client = new MongoClient(process.env.MONGODB_URI);
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || "restaurant_qr");
  const category = await db.collection("categories").findOne({ name: categoryName });
  const matchingItems = await db.collection("items").find({ name: { $in: dishes.map((dish) => dish.name) } }).project({ _id: 0, id: 1, name: 1, category_id: 1 }).toArray();
  const foreignItems = category
    ? await db.collection("items").find({ name: { $in: dishes.map((dish) => dish.name) }, category_id: { $ne: category.id } }).project({ _id: 0, name: 1, category_id: 1 }).toArray()
    : [];
  const lastCategory = await db.collection("categories").find({}).sort({ display_order: -1 }).limit(1).project({ _id: 0, display_order: 1 }).next();
  if (foreignItems.length > 0 && category) throw new Error(`Refusing to move an existing item from another category: ${foreignItems.map((item) => item.name).join(", ")}`);
  if (!apply) { console.log(JSON.stringify({ dryRun: true, categoryExists: Boolean(category), matchingItems: matchingItems.length, willCreate: dishes.length - matchingItems.length }, null, 2)); process.exit(0); }
  const resolvedCategory = category || { id: randomUUID(), name: categoryName, display_order: (lastCategory?.display_order ?? 0) + 1, is_active: true };
  if (!category) await db.collection("categories").insertOne(resolvedCategory);
  const imageUrls = await Promise.all(dishes.map(async (dish) => [dish.name, await upload(dish)]));
  const urlByName = new Map(imageUrls);
  const existingByName = new Map(matchingItems.map((item) => [item.name, item]));
  const itemIds = new Map(dishes.map((dish) => [dish.name, existingByName.get(dish.name)?.id || randomUUID()]));
  const result = await db.collection("items").bulkWrite(dishes.map((dish, index) => ({ updateOne: { filter: { id: itemIds.get(dish.name) }, upsert: true, update: { $set: { category_id: resolvedCategory.id, name: dish.name, description: dish.description, price: dish.price, image_url: urlByName.get(dish.name), is_vegetarian: dish.vegetarian, is_available: true, display_order: index + 1, prep_time_minutes: 20, variants: [], addons: [], updated_at: new Date().toISOString() }, $setOnInsert: { id: itemIds.get(dish.name) } } } }))); 
  const saved = await db.collection("items").find({ name: { $in: dishes.map((dish) => dish.name) }, category_id: resolvedCategory.id }).project({ _id: 0, name: 1, image_url: 1 }).toArray();
  if (saved.length !== dishes.length || saved.some((item) => !item.image_url?.startsWith("https://res.cloudinary.com/"))) throw new Error("Database verification failed after the update.");
  console.log(JSON.stringify({ category: resolvedCategory.name, categoryCreated: !category, matched: saved.length, modified: result.modifiedCount, upserted: result.upsertedCount, verified: saved.length }, null, 2));
} finally { await client.close(); }
