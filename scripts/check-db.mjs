import fs from 'node:fs';
import path from 'node:path';
import { MongoClient } from 'mongodb';

for (const f of ['.env.local', '.env']) {
  try {
    const p = path.resolve(process.cwd(), f);
    if (fs.existsSync(p)) process.loadEnvFile(p);
  } catch (e) {}
}

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db(process.env.MONGODB_DB || 'restaurant_qr');
const settings = await db.collection('settings').findOne({});
console.log('SETTINGS:', JSON.stringify(settings, null, 2));

const items = await db.collection('menu_items').find({ image: { $exists: true, $ne: '' } }).project({ name: 1, image: 1, category: 1 }).toArray();
console.log('TOTAL ITEMS WITH IMAGES:', items.length);
console.log('SAMPLE ITEMS:', JSON.stringify(items.slice(0, 10), null, 2));

await client.close();
