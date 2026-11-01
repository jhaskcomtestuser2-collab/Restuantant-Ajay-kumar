import fs from "fs";
import path from "path";
import { MongoClient } from "mongodb";

for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";

const client = new MongoClient(uri);

async function run() {
  await client.connect();
  const db = client.db(dbName);
  const categories = await db.collection("categories").find({}).toArray();
  const dbItems = await db.collection("items").find({}).toArray();

  const finalMenuText = fs.readFileSync(path.resolve(process.cwd(), "finalmenu.md"), "utf8");
  const finalMenuLines = finalMenuText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  const categoryHeadings = [
    "VEG CHINESE STARTERS",
    "NON-VEG CHINESE STARTERS",
    "INDIAN STARTERS & SOUPS",
    "VEG TANDOOR STARTERS",
    "NON-VEG TANDOOR STARTERS",
    "SIGNATURE COMBOS",
    "VEG MAIN COURSE & DAL",
    "EGG, CHICKEN & MUTTON MAIN COURSE",
    "BREAD BASKET",
    "BIRYANI, RICE & NOODLES",
    "ROLLS, MAGGI, PASTA & LIGHT BITES",
    "SHAKES, COFFEE, MOCKTAILS & DESSERTS"
  ];

  let currentCat = null;
  const parsedFinal = [];

  for (let i = 0; i < finalMenuLines.length; i++) {
    const line = finalMenuLines[i];
    if (/^Z CAFE & RESTRO/i.test(line) || /^\d+$/.test(line) || /F O O D/i.test(line) || /OUR MENU/i.test(line) || /Suggested dine-in/i.test(line) || /pricing and applicable/i.test(line)) {
      continue;
    }
    
    const foundHeading = categoryHeadings.find(h => h.toUpperCase() === line.toUpperCase());
    if (foundHeading) {
      currentCat = foundHeading;
      continue;
    }

    let name = "";
    let priceStr = "";

    if (line.includes("■")) {
      const parts = line.split("■");
      name = parts[0].trim();
      priceStr = "■" + parts.slice(1).join("■").trim();
    } else if (i + 1 < finalMenuLines.length && finalMenuLines[i + 1].startsWith("■")) {
      name = line;
      priceStr = finalMenuLines[i + 1];
      i++;
    } else {
      continue;
    }

    parsedFinal.push({
      categoryHeading: currentCat,
      rawName: name,
      rawPrice: priceStr
    });
  }

  // Active official items in DB
  const officialDbItems = dbItems.filter(i => i.seed_source === "official-z-cafe-menu-transcription-v1");
  console.log(`DB official items count: ${officialDbItems.length}`);
  console.log(`Parsed finalmenu.md lines count: ${parsedFinal.length}`);

  // Normalize string for fuzzy matching
  const clean = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  const exactMatches = [];
  const priceDifferences = [];
  const missingInDb = [];
  const unmatchedDb = new Set(officialDbItems.map(i => i.id));

  for (const f of parsedFinal) {
    const fClean = clean(f.rawName);
    // Find matching in DB
    const found = officialDbItems.find(d => {
      const dCleanName = clean(d.name);
      const dCleanSrc = clean(d.source_name);
      return dCleanName === fClean || dCleanSrc === fClean || fClean.includes(dCleanName) || dCleanName.includes(fClean);
    });

    if (found) {
      unmatchedDb.delete(found.id);
      // parse final price
      const prices = [...f.rawPrice.matchAll(/\d+/g)].map(m => Number(m[0]));
      const mainPrice = prices[0] || 0;
      if (found.price !== mainPrice || found.price_status !== "fixed" || !found.is_available) {
        priceDifferences.push({
          name: f.rawName,
          dbName: found.name,
          dbPrice: found.price,
          dbPriceStatus: found.price_status,
          dbAvailable: found.is_available,
          finalPrice: mainPrice,
          finalRawPrice: f.rawPrice,
          dbVariants: found.variants
        });
      } else {
        exactMatches.push({ name: f.rawName, price: mainPrice });
      }
    } else {
      missingInDb.push(f);
    }
  }

  console.log(`Exact matches (price & availability already match): ${exactMatches.length}`);
  console.log(`Price/Status/Availability differences: ${priceDifferences.length}`);
  console.log(`Missing in DB from finalmenu.md: ${missingInDb.length}`);
  if (missingInDb.length > 0) {
    console.log("Missing items:", missingInDb);
  }
  console.log(`DB items not matched from finalmenu.md: ${unmatchedDb.size}`);
  for (const id of unmatchedDb) {
    const it = officialDbItems.find(i => i.id === id);
    console.log(`  - DB item: "${it.name}" (source: "${it.source_name}", price: ${it.price}, status: ${it.price_status})`);
  }

  console.log("\nSample 10 Price Differences:");
  for (const diff of priceDifferences.slice(0, 10)) {
    console.log(`  - ${diff.name}: DB price=${diff.dbPrice} (status=${diff.dbPriceStatus}, avail=${diff.dbAvailable}) -> finalmenu=${diff.finalPrice} (${diff.finalRawPrice})`);
  }

  await client.close();
}

run().catch(console.error);

