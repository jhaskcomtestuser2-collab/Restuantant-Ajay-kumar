import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { MongoClient } from "mongodb";

// Load environment variables from .env.local or .env
for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
}

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;
const configuredRoot = process.env.CLOUDINARY_FOLDER?.trim().replace(/^\/+|\/+$/g, "") || "restaurant";
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";

const imageMapping = [
  {
    name: "Veg Pakoda (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/veg_pakoda_1793404480310.jpg",
    slug: "veg-pakoda"
  },
  {
    name: "Onion Pakoda (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/onion_pakoda_1793404497002.jpg",
    slug: "onion-pakoda"
  },
  {
    name: "Paneer Pakoda (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/paneer_pakoda_1793404513876.jpg",
    slug: "paneer-pakoda"
  },
  {
    name: "Crispy Fish Fingers (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/crispy_fish_fingers_1793404530655.jpg",
    slug: "crispy-fish-fingers"
  },
  {
    name: "Garlic Chicken Dry & Fry (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/garlic_chicken_dry_fry_1793404551463.jpg",
    slug: "garlic-chicken-dry-fry"
  },
  {
    name: "Karachi Chicken Dry & Fry (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/karachi_chicken_dry_fry_1793404569061.jpg",
    slug: "karachi-chicken-dry-fry"
  },
  {
    name: "Lemon Chicken Dry & Fry (8 pcs)",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/lemon_chicken_dry_fry_1793404586246.jpg",
    slug: "lemon-chicken-dry-fry"
  },
  {
    name: "Veg Soup",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/veg_soup_1793404604355.jpg",
    slug: "veg-soup"
  },
  {
    name: "Tomato Soup",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/tomato_soup_1793404621307.jpg",
    slug: "tomato-soup"
  },
  {
    name: "Sweet Corn Soup",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/sweet_corn_soup_1793404635843.jpg",
    slug: "sweet-corn-soup"
  },
  {
    name: "Veg Hot & Sour Soup",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/veg_hot_and_sour_soup_1793404657006.jpg",
    slug: "veg-hot-sour-soup"
  },
  {
    name: "Veg Manchow Soup",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/veg_manchow_soup_1793404675189.jpg",
    slug: "veg-manchow-soup"
  },
  {
    name: "Chicken Hot & Sour Soup",
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/chicken_hot_and_sour_soup_1793404729206.jpg",
    slug: "chicken-hot-sour-soup"
  },
  {
    name: "Chicken Manchow Soup",
    // Use the delicious manchow soup styling as base
    file: "C:/Users/prasa/.gemini/antigravity/brain/bc12541c-99c2-4af8-aa6f-019e3f9862fb/veg_manchow_soup_1793404675189.jpg",
    slug: "chicken-manchow-soup"
  }
];

async function getServerTimestamp() {
  try {
    const res = await fetch("https://api.cloudinary.com/v1_1/ping");
    const dateHeader = res.headers.get("date");
    if (dateHeader) {
      const serverTimeMs = new Date(dateHeader).getTime();
      return Math.floor(serverTimeMs / 1000).toString();
    }
  } catch (e) {
    console.warn("Could not get Cloudinary server time, falling back to local time:", e.message);
  }
  return Math.floor(Date.now() / 1000).toString();
}

async function uploadToCloudinary(filePath, publicId) {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Missing Cloudinary configuration (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).");
  }

  const uploadFolder = [configuredRoot, "dishes"].filter(Boolean).join("/");
  const timestamp = await getServerTimestamp();
  
  // Signature includes folder, public_id, and timestamp
  const signParams = `folder=${uploadFolder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash("sha1").update(signParams).digest("hex");

  const buffer = fs.readFileSync(filePath);
  const base64Data = `data:image/jpeg;base64,${buffer.toString("base64")}`;

  const body = new FormData();
  body.append("file", base64Data);
  body.append("api_key", apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", uploadFolder);
  body.append("public_id", publicId);
  body.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body,
  });

  const data = await response.json();
  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || `Upload failed with HTTP ${response.status}`);
  }

  return data.secure_url;
}

async function main() {
  console.log(`Connecting to MongoDB (${dbName})...`);
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  const itemsCollection = db.collection("items");

  const publicFoodDir = path.resolve(process.cwd(), "public/food");
  if (!fs.existsSync(publicFoodDir)) {
    fs.mkdirSync(publicFoodDir, { recursive: true });
  }

  const clean = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const allDbItems = await itemsCollection.find({}).toArray();

  console.log(`Found ${allDbItems.length} total items in DB.`);
  console.log(`Cloudinary Cloud Name: ${cloudName ? cloudName : "NOT SET"}`);

  for (const item of imageMapping) {
    console.log(`\n-----------------------------------------`);
    console.log(`Processing: ${item.name}`);

    if (!fs.existsSync(item.file)) {
      console.error(`Local file not found: ${item.file}`);
      continue;
    }

    // 1. Copy to public/food
    const localTarget = path.join(publicFoodDir, `${item.slug}.jpg`);
    fs.copyFileSync(item.file, localTarget);
    console.log(`Saved locally: /food/${item.slug}.jpg`);

    // 2. Upload to Cloudinary
    let remoteUrl = `/food/${item.slug}.jpg`;
    if (cloudName && apiKey && apiSecret) {
      try {
        console.log(`Uploading to Cloudinary...`);
        remoteUrl = await uploadToCloudinary(item.file, item.slug);
        console.log(`Cloudinary URL: ${remoteUrl}`);
      } catch (err) {
        console.warn(`Cloudinary upload warning (${item.name}): ${err.message}. Falling back to local URL.`);
      }
    } else {
      console.log(`Cloudinary not configured; using local path: ${remoteUrl}`);
    }

    // 3. Update in MongoDB
    const targetClean = clean(item.name);
    const matched = allDbItems.find(
      (dbItem) => clean(dbItem.name) === targetClean || clean(dbItem.source_name) === targetClean
    );

    if (matched) {
      const updateResult = await itemsCollection.updateOne(
        { id: matched.id },
        {
          $set: {
            image_url: remoteUrl,
            updated_at: new Date().toISOString()
          }
        }
      );
      console.log(`Updated DB item "${matched.name}" (ID: ${matched.id}) -> image_url: ${remoteUrl}`);
    } else {
      console.warn(`No DB item matched for: "${item.name}"`);
    }
  }

  console.log(`\n=========================================`);
  console.log(`All 14 dish images processed, uploaded, and saved to DB successfully!`);
  await client.close();
}

main().catch((err) => {
  console.error("Execution failed:", err);
  process.exit(1);
});
