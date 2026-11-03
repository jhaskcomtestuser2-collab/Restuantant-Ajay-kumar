import fs from 'node:fs';
import path from 'node:path';
import { MongoClient } from 'mongodb';

for (const envFileName of ['.env.local', '.env']) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'restaurant_qr';

if (!uri) {
  console.log('No MONGODB_URI found.');
  process.exit(0);
}

const client = new MongoClient(uri);
await client.connect();
const db = client.db(dbName);
const result = await db.collection('settings').updateMany(
  {},
  {
    $set: {
      phone: '+91 70332 30579',
      name: 'Z CAFE & RESTRO',
      hotel_name: 'Z CAFE & RESTRO',
      address: 'First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002',
      updated_at: new Date().toISOString(),
    },
  }
);
console.log('Updated settings phone to +91 70332 30579:', result.modifiedCount);
await client.close();
