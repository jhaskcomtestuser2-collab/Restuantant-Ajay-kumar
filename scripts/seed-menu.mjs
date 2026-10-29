import fs from "fs";
import path from "path";
import { MongoClient } from "mongodb";
import { DEFAULT_MENU_CATEGORIES, DEFAULT_MENU_ITEMS, DEFAULT_MENU_METADATA } from "../data/default-menu.mjs";

for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (!fs.existsSync(envPath)) continue;
  if (typeof process.loadEnvFile === "function") process.loadEnvFile(envPath);
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
const shouldApply = process.argv.includes("--apply");
if (!uri) throw new Error("Set MONGODB_URI before running the menu seed.");

const LEGACY_SEED_SOURCE = "average-patna-cafe-menu-v1";
const REPLACEMENT_ARCHIVE_REASON = "Replaced by supplied official Z CAFE menu";
const LEGACY_CATEGORY_IDS = [
  "menu-category-paneer",
  "menu-category-starters",
  "menu-category-main-course",
  "menu-category-biryani-rice",
  "menu-category-chinese",
  "menu-category-pizza-burgers",
  "menu-category-breads",
  "menu-category-beverages",
  "menu-category-desserts",
];

const normalize = (value) => String(value || "").trim().toLocaleLowerCase("en-IN");
const client = new MongoClient(uri);

try {
  await client.connect();
  const db = client.db(dbName);
  const categoriesCollection = db.collection("categories");
  const itemsCollection = db.collection("items");
  const existingCategories = await categoriesCollection.find({}, { projection: { _id: 0 } }).toArray();
  const existingItems = await itemsCollection.find({}, { projection: { _id: 0 } }).toArray();
  const referencedItemIds = new Set(await db.collection("orders").distinct("items.menu_item_id"));
  const legacyItems = existingItems.filter((item) => item.seed_source === LEGACY_SEED_SOURCE && item.archive_reason !== REPLACEMENT_ARCHIVE_REASON);
  const legacyItemIdsToArchive = legacyItems.map((item) => item.id);
  const referencedLegacyItems = legacyItems.filter((item) => referencedItemIds.has(item.id)).length;
  const legacyCategoryIds = existingCategories
    .filter((category) => LEGACY_CATEGORY_IDS.includes(category.id) && category.archive_reason !== REPLACEMENT_ARCHIVE_REASON)
    .map((category) => category.id);
  const categoryIdMap = new Map();
  const categoryPlans = [];

  for (const category of DEFAULT_MENU_CATEGORIES) {
    const acceptedNames = new Set([category.name, ...category.aliases].map(normalize));
    const existing = existingCategories.find((candidate) => candidate.id === category.id || acceptedNames.has(normalize(candidate.name)));
    if (existing) {
      categoryIdMap.set(category.id, existing.id);
      const updates = {};
      if (category.aliases.map(normalize).includes(normalize(existing.name))) updates.name = category.name;
      if (!Number.isFinite(Number(existing.display_order))) updates.display_order = category.display_order;
      if (typeof existing.is_active !== "boolean") updates.is_active = true;
      categoryPlans.push({ action: Object.keys(updates).length ? "complete" : "preserve", id: existing.id, name: category.name, updates });
    } else {
      categoryIdMap.set(category.id, category.id);
      categoryPlans.push({ action: "insert", id: category.id, name: category.name, document: { id: category.id, name: category.name, display_order: category.display_order, is_active: category.is_active } });
    }
  }

  const itemPlans = DEFAULT_MENU_ITEMS.map((item) => {
    const categoryId = categoryIdMap.get(item.category_id);
    const existing = existingItems.find((candidate) => candidate.id === item.id || (candidate.category_id === categoryId && normalize(candidate.name) === normalize(item.name)));
    if (!existing) return { action: "insert", id: item.id, name: item.name, document: { ...item, category_id: categoryId, seed_source: DEFAULT_MENU_METADATA.source } };

    const updates = {};
    if (!String(existing.description || "").trim()) updates.description = item.description;
    if (!String(existing.image_url || "").trim()) updates.image_url = item.image_url;
    if (!Number.isFinite(Number(existing.price)) || (item.price > 0 && Number(existing.price) <= 0)) updates.price = item.price;
    if (!String(existing.price_label || "").trim()) updates.price_label = item.price_label;
    if (!String(existing.price_status || "").trim()) updates.price_status = item.price_status;
    if (!String(existing.dietary_type || "").trim()) updates.dietary_type = item.dietary_type;
    if (!String(existing.source_name || "").trim()) updates.source_name = item.source_name;
    if (!Number.isFinite(Number(existing.source_page))) updates.source_page = item.source_page;
    if (!String(existing.seed_source || "").trim()) updates.seed_source = DEFAULT_MENU_METADATA.source;
    if (typeof existing.is_vegetarian !== "boolean") updates.is_vegetarian = item.is_vegetarian;
    if (typeof existing.is_available !== "boolean") updates.is_available = item.is_available;
    if (!Number.isFinite(Number(existing.display_order))) updates.display_order = item.display_order;
    if (!Number.isFinite(Number(existing.prep_time_minutes))) updates.prep_time_minutes = item.prep_time_minutes;
    if (!Array.isArray(existing.variants)) updates.variants = item.variants;
    if (!Array.isArray(existing.addons)) updates.addons = item.addons;
    if (typeof existing.is_chef_special !== "boolean") updates.is_chef_special = item.is_chef_special;
    return { action: Object.keys(updates).length ? "complete" : "preserve", id: existing.id, name: item.name, updates };
  });

  const summary = {
    mode: shouldApply ? "apply" : "preview",
    database: dbName,
    before: { categories: existingCategories.length, items: existingItems.length },
    categories: {
      insert: categoryPlans.filter((plan) => plan.action === "insert").length,
      complete: categoryPlans.filter((plan) => plan.action === "complete").length,
      preserve: categoryPlans.filter((plan) => plan.action === "preserve").length,
    },
    items: {
      insert: itemPlans.filter((plan) => plan.action === "insert").length,
      complete: itemPlans.filter((plan) => plan.action === "complete").length,
      preserve: itemPlans.filter((plan) => plan.action === "preserve").length,
    },
    legacy_cleanup: {
      archive_items: legacyItemIdsToArchive.length,
      referenced_items_preserved: referencedLegacyItems,
      retire_categories: legacyCategoryIds.length,
    },
    pricing_note: DEFAULT_MENU_METADATA.pricing_note,
  };

  console.log(JSON.stringify(summary, null, 2));
  if (!shouldApply) {
    console.log("Preview only. Run `npm run db:seed:menu:apply` to apply these non-destructive inserts and missing-field updates.");
    process.exitCode = 0;
  } else {
    await Promise.all([
      categoriesCollection.createIndex({ id: 1 }, { unique: true }),
      itemsCollection.createIndex({ id: 1 }, { unique: true }),
      itemsCollection.createIndex({ category_id: 1, is_available: 1, display_order: 1 }),
    ]);
    if (legacyItemIdsToArchive.length) {
      await itemsCollection.updateMany(
        { id: { $in: legacyItemIdsToArchive } },
        { $set: { is_available: false, archived_at: new Date().toISOString(), archive_reason: REPLACEMENT_ARCHIVE_REASON } },
      );
    }
    if (legacyCategoryIds.length) {
      await categoriesCollection.updateMany(
        { id: { $in: legacyCategoryIds } },
        { $set: { is_active: false, archived_at: new Date().toISOString(), archive_reason: REPLACEMENT_ARCHIVE_REASON } },
      );
    }
    for (const plan of categoryPlans) {
      if (plan.action === "insert") await categoriesCollection.updateOne({ id: plan.id }, { $setOnInsert: plan.document }, { upsert: true });
      if (plan.action === "complete") await categoriesCollection.updateOne({ id: plan.id }, { $set: plan.updates });
    }
    for (const plan of itemPlans) {
      if (plan.action === "insert") await itemsCollection.updateOne({ id: plan.id }, { $setOnInsert: plan.document }, { upsert: true });
      if (plan.action === "complete") await itemsCollection.updateOne({ id: plan.id }, { $set: plan.updates });
    }
    const after = {
      categories_total: await categoriesCollection.countDocuments(),
      categories_active: await categoriesCollection.countDocuments({ is_active: true }),
      items_total: await itemsCollection.countDocuments(),
      items_available: await itemsCollection.countDocuments({ is_available: true }),
      official_items: await itemsCollection.countDocuments({ seed_source: DEFAULT_MENU_METADATA.source }),
    };
    console.log(JSON.stringify({ applied: true, after }, null, 2));
  }
} finally {
  await client.close();
}
