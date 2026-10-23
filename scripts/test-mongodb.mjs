import { MongoClient } from "mongodb";
import fs from "fs";
import path from "path";

// Automatically load .env.local or .env for standalone execution outside Next.js
for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath)) {
    try {
      if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(envPath);
      } else {
        const content = fs.readFileSync(envPath, "utf-8");
        for (const line of content.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim();
            if (!process.env[key]) process.env[key] = val;
          }
        }
      }
    } catch {}
  }
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
if (!uri) throw new Error("Set MONGODB_URI in .env.local or environment variables before running db:check");

const client = new MongoClient(uri);
try {
  await client.connect();
  const db = client.db(dbName);
  await db.command({ ping: 1 });
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  console.log(`MongoDB connected: ${dbName}`);
  console.log(`Collections: ${collections.map((item) => item.name).join(", ") || "none yet"}`);
} finally {
  await client.close();
}
