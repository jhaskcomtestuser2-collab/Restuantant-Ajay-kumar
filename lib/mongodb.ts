import { MongoClient, type Db } from "mongodb";

const databaseName = process.env.MONGODB_DB || "restaurant_qr";

declare global {
  // eslint-disable-next-line no-var
  var __restaurantMongoClient: MongoClient | undefined;
  // eslint-disable-next-line no-var
  var __restaurantMongoDbPromise: Promise<Db> | undefined;
  // eslint-disable-next-line no-var
  var __restaurantIndexesPromise: Promise<void> | undefined;
}

export async function getMongoDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured. Add it to .env.local.");
  
  if (!globalThis.__restaurantMongoDbPromise) {
    const client = globalThis.__restaurantMongoClient ?? new MongoClient(uri, {
      maxPoolSize: 50,
      minPoolSize: 5,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    globalThis.__restaurantMongoClient = client;
    globalThis.__restaurantMongoDbPromise = client.connect()
      .then((connected) => connected.db(databaseName))
      .catch((error: unknown) => {
        globalThis.__restaurantMongoDbPromise = undefined;
        throw error;
      });
  }

  const db = await globalThis.__restaurantMongoDbPromise;

  // Run index verification once in background without blocking every runtime query
  if (!globalThis.__restaurantIndexesPromise) {
    globalThis.__restaurantIndexesPromise = (async () => {
      try {
        await Promise.all([
          db.collection("users").createIndex({ email: 1 }, { unique: true }),
          db.collection("tables").createIndex({ qr_token: 1 }, { unique: true }),
          db.collection("sessions").createIndex({ table_id: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["active", "bill_generated"] } } }),
          db.collection("orders").createIndex({ created_at: -1 }),
          db.collection("orders").createIndex({ session_id: 1, status: 1 }),
          db.collection("invoices").createIndex({ session_id: 1 }, { unique: true }),
          db.collection("invoices").createIndex({ public_token: 1 }, { unique: true, sparse: true }),
          db.collection("invoices").createIndex({ generated_at: -1 }),
          db.collection("payments").createIndex({ invoice_id: 1 }, { unique: true }),
          db.collection("payments").createIndex({ paid_at: -1 }),
          db.collection("customers").createIndex({ phone: 1 }, { unique: true }),
          db.collection("customer_visits").createIndex({ session_id: 1 }, { unique: true }),
          db.collection("customer_visits").createIndex({ customer_id: 1, visited_at: -1 }),
          db.collection("coupons").createIndex({ id: 1 }, { unique: true }),
          db.collection("coupons").createIndex({ code: 1 }, { unique: true }),
          db.collection("coupons").createIndex({ customer_id: 1, status: 1 }),
          db.collection("service_requests").createIndex({ table_id: 1, status: 1 }),
          db.collection("service_requests").createIndex({ created_at: -1 }),
          db.collection("reviews").createIndex({ created_at: -1 }),
          db.collection("prebookings").createIndex({ deduplication_key: 1 }, { unique: true, sparse: true }),
          db.collection("prebookings").createIndex({ status: 1, event_at: 1 }),
          db.collection("prebookings").createIndex({ created_at: -1 }),
        ]);
      } catch (err) {
        console.warn("MongoDB index initialization warning (non-fatal):", err);
      }
    })();
  }

  return db;
}
