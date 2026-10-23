import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
if (!uri) throw new Error("Set MONGODB_URI before running db:check");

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
