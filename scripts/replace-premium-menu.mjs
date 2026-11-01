import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";
import { DEFAULT_MENU_CATEGORIES, DEFAULT_MENU_ITEMS, DEFAULT_MENU_METADATA } from "../data/default-menu.mjs";

for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
const shouldApply = process.argv.includes("--apply");
if (!uri) throw new Error("Set MONGODB_URI before running the menu replacement.");

const client = new MongoClient(uri);

try {
  await client.connect();
  const db = client.db(dbName);
  const categories = db.collection("categories");
  const items = db.collection("items");
  const [currentCategoryCount, currentItemCount] = await Promise.all([
    categories.countDocuments(),
    items.countDocuments(),
  ]);

  const summary = {
    mode: shouldApply ? "apply" : "preview",
    database: dbName,
    new_menu: { categories: DEFAULT_MENU_CATEGORIES.length, items: DEFAULT_MENU_ITEMS.length, source: DEFAULT_MENU_METADATA.source },
    collections_to_replace: {
      categories: currentCategoryCount,
      items: currentItemCount,
    },
  };
  console.log(JSON.stringify(summary, null, 2));

  if (!shouldApply) {
    console.log("Preview only. Run npm run db:replace:premium-menu:apply to delete all existing categories and items, then publish the PDF catalog.");
  } else {
    await Promise.all([
      categories.createIndex({ id: 1 }, { unique: true }),
      items.createIndex({ id: 1 }, { unique: true }),
      items.createIndex({ category_id: 1, is_available: 1, display_order: 1 }),
    ]);
    await Promise.all([categories.deleteMany({}), items.deleteMany({})]);
    await Promise.all([
      categories.insertMany(DEFAULT_MENU_CATEGORIES.map((category) => ({ ...category, source: DEFAULT_MENU_METADATA.source }))),
      items.insertMany(DEFAULT_MENU_ITEMS.map((item) => ({ ...item, seed_source: DEFAULT_MENU_METADATA.source }))),
    ]);
    console.log(JSON.stringify({
      applied: true,
      active_categories: await categories.countDocuments({ is_active: true }),
      available_items: await items.countDocuments({ is_available: true }),
      premium_menu_items: await items.countDocuments({ seed_source: DEFAULT_MENU_METADATA.source }),
    }, null, 2));
  }
} finally {
  await client.close();
}
