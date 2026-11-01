import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { MongoClient } from "mongodb";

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

async function uploadLocalImage(filePath, folder = "dishes") {
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials missing in environment variables.");
  }

  const uploadFolder = [configuredRoot, folder].filter(Boolean).join("/");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha1").update(`folder=${uploadFolder}&timestamp=${timestamp}${apiSecret}`).digest("hex");

  const buffer = fs.readFileSync(filePath);
  const base64Data = `data:image/jpeg;base64,${buffer.toString("base64")}`;

  const formData = new FormData();
  formData.append("file", base64Data);
  formData.append("api_key", apiKey);
  formData.append("timestamp", timestamp);
  formData.append("folder", uploadFolder);
  formData.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok || !data.secure_url) {
    throw new Error(`Cloudinary upload failed: ${data.error?.message || res.statusText}`);
  }

  return data.secure_url;
}

export async function processDishImages(mapping) {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(dbName);
    const itemsCollection = db.collection("items");
    const clean = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

    const allDbItems = await itemsCollection.find({}).toArray();
    const results = [];

    for (const [dishName, filePath] of Object.entries(mapping)) {
      if (!fs.existsSync(filePath)) {
        console.error(`File does not exist: ${filePath}`);
        results.push({ dishName, status: "error", error: "File not found" });
        continue;
      }

      console.log(`Uploading image for "${dishName}" from: ${filePath}...`);
      try {
        const cloudinaryUrl = await uploadLocalImage(filePath, "dishes");
        console.log(`Uploaded to Cloudinary: ${cloudinaryUrl}`);

        const targetClean = clean(dishName);
        const matched = allDbItems.find(
          (item) => clean(item.name) === targetClean || clean(item.source_name) === targetClean
        );

        if (matched) {
          await itemsCollection.updateOne(
            { id: matched.id },
            { $set: { image_url: cloudinaryUrl, updated_at: new Date().toISOString() } }
          );
          console.log(`Updated DB item "${matched.name}" (ID: ${matched.id})`);
          results.push({ dishName, status: "success", id: matched.id, url: cloudinaryUrl });
        } else {
          console.warn(`No DB item found for "${dishName}"`);
          results.push({ dishName, status: "uploaded_but_no_db_item", url: cloudinaryUrl });
        }
      } catch (err) {
        console.error(`Error processing "${dishName}":`, err.message);
        results.push({ dishName, status: "error", error: err.message });
      }
    }

    return results;
  } finally {
    await client.close();
  }
}

