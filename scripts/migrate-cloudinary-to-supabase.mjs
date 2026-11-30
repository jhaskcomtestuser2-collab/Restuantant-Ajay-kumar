#!/usr/bin/env node
/**
 * Move every Cloudinary asset referenced by the app to Supabase Storage.
 *
 * Usage:
 *   node scripts/migrate-cloudinary-to-supabase.mjs                 # dry run (default): scan + size report, no writes
 *   node scripts/migrate-cloudinary-to-supabase.mjs --apply         # download, compress to WebP (<=800px), upload to Supabase & update MongoDB
 *   node scripts/migrate-cloudinary-to-supabase.mjs --rollback=migration-output/backup-<ts>.json
 *
 * Options:
 *   --collections=LIST    Comma-separated MongoDB collections to scan (default: items)
 *   --all-collections     Scan every collection in MongoDB instead of only `items`
 *   --list-non-supabase   Print every item in `items` whose image_url is not on Supabase yet
 *   --no-compress         Skip WebP compression/resizing and upload original files as-is
 *   --max-width=N         Max image width when compressing (default 800)
 *   --quality=N           WebP quality 1-100 when compressing (default 78)
 *   --no-size-check       Skip the HEAD requests that measure total size during a dry run
 *   --concurrency=N       Parallel downloads/uploads (default 4)
 *
 * Env (read from .env.local / .env):
 *   MONGODB_URI, MONGODB_DB, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET
 *
 * Safety:
 *   - Scans every collection and every (nested) string field for res.cloudinary.com URLs.
 *   - migration-output/cloudinary-supabase-map.json keeps old URL -> new URL. Already-uploaded URLs
 *     are reused, so re-running is safe (idempotent). Uploads use upsert.
 *   - Before touching MongoDB, writes migration-output/backup-<ts>.json with the original value of
 *     every field it will change. --rollback=<file> restores those values exactly.
 *   - Repo files that hold Cloudinary URLs (public/events/cloudinary.json) are rewritten too, with a
 *     copy saved in the backup folder.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";

for (const file of [".env.local", ".env"]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const APPLY = flag("apply");
const ROLLBACK = opt("rollback", null);
const LIST_NON_SUPABASE = flag("list-non-supabase");
const ALL_COLLECTIONS = flag("all-collections");
const COLLECTIONS = ALL_COLLECTIONS
  ? null
  : opt("collections", "items").split(",").map((s) => s.trim()).filter(Boolean);
const COMPRESS = !flag("no-compress");
const MAX_WIDTH = Number(opt("max-width", 800));
const QUALITY = Number(opt("quality", 78));
const SIZE_CHECK = !flag("no-size-check");
const CONCURRENCY = Number(opt("concurrency", 4));

const OUT_DIR = path.resolve("migration-output");
const MAP_FILE = path.join(OUT_DIR, "cloudinary-supabase-map.json");
const REPO_FILES = ["public/events/cloudinary.json"];
const CLOUDINARY_RE = /https?:\/\/res\.cloudinary\.com\/[^\s"'<>()\\]+/g;
const FREE_TIER_BYTES = 1024 ** 3;

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB = process.env.MONGODB_DB || "restaurant_qr";
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_STORAGE_BUCKET;

if (!MONGODB_URI) fail("MONGODB_URI is not set.");
if (APPLY && !ROLLBACK && (!SUPABASE_URL || !SUPABASE_KEY || !BUCKET)) {
  fail("Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET in .env.local before --apply.");
}

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

const fmt = (bytes) => (bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`);

// ---------- scanning ----------

/** Recursively collect Cloudinary URLs from any value. */
function collectUrls(value, out) {
  if (typeof value === "string") {
    for (const m of value.matchAll(CLOUDINARY_RE)) out.add(m[0]);
  } else if (Array.isArray(value)) {
    for (const v of value) collectUrls(v, out);
  } else if (value && typeof value === "object" && value.constructor?.name === "Object") {
    for (const v of Object.values(value)) collectUrls(v, out);
  }
  return out;
}

/** Return a copy of value with Cloudinary URLs replaced via the map. */
function replaceUrls(value, map) {
  if (typeof value === "string") return value.replace(CLOUDINARY_RE, (url) => map[url]?.newUrl ?? url);
  if (Array.isArray(value)) return value.map((v) => replaceUrls(v, map));
  if (value && typeof value === "object" && value.constructor?.name === "Object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceUrls(v, map)]));
  }
  return value;
}

async function scanDatabase(db) {
  const hits = []; // { collection, _id, fields: { key: originalValue } }
  const perCollection = {};
  const urls = new Set();
  const collections = COLLECTIONS
    ? COLLECTIONS
    : (await db.listCollections({}, { nameOnly: true }).toArray())
        .map((c) => c.name)
        .filter((n) => !n.startsWith("system."));
  for (const name of collections) {
    let docs = 0;
    let refs = 0;
    for await (const doc of db.collection(name).find({})) {
      const fields = {};
      for (const [key, value] of Object.entries(doc)) {
        if (key === "_id") continue;
        const found = collectUrls(value, new Set());
        if (found.size) {
          fields[key] = value;
          refs += found.size;
          found.forEach((u) => urls.add(u));
        }
      }
      if (Object.keys(fields).length) {
        docs++;
        hits.push({ collection: name, _id: doc._id, fields });
      }
    }
    if (docs) perCollection[name] = { docs, refs };
  }
  return { hits, perCollection, urls };
}

function scanRepoFiles() {
  const files = [];
  const urls = new Set();
  for (const file of REPO_FILES) {
    if (!fs.existsSync(file)) continue;
    const found = collectUrls(fs.readFileSync(file, "utf8"), new Set());
    if (found.size) {
      files.push({ file, count: found.size });
      found.forEach((u) => urls.add(u));
    }
  }
  return { files, urls };
}

// ---------- Cloudinary URL -> storage key ----------

function storageKeyFor(url, compress) {
  const u = new URL(url);
  const parts = u.pathname.split("/").filter(Boolean); // [cloud, resource, type, ...rest]
  const resource = parts[1] || "image";
  let rest = parts.slice(3);
  const transforms = [];
  while (rest.length > 1 && (rest[0].includes(",") || /^[a-z]{1,3}_[^/]+$/.test(rest[0]))) transforms.push(rest.shift());
  if (rest.length > 1 && /^v\d+$/.test(rest[0])) rest.shift();
  let key = rest.map((s) => decodeURIComponent(s).replace(/[^A-Za-z0-9._-]+/g, "-")).join("/");
  if (transforms.length) {
    const h = createHash("sha1").update(transforms.join("/")).digest("hex").slice(0, 8);
    key = `variants/${h}/${key}`;
  }
  if (compress && resource === "image" && !/\.svg$/i.test(key)) {
    key = key.replace(/\.[A-Za-z0-9]+$/, "") + ".webp";
  }
  return `${resource}/${key}`;
}

function publicUrl(key) {
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

// ---------- helpers ----------

async function pool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }));
  return results;
}

async function fetchWithRetry(url, init, tries = 4) {
  let lastError;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
  throw lastError;
}

function loadMap() {
  return fs.existsSync(MAP_FILE) ? JSON.parse(fs.readFileSync(MAP_FILE, "utf8")) : {};
}

function saveMap(map) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 2) + "\n");
}

// ---------- Supabase ----------

const sbHeaders = () => ({ Authorization: `Bearer ${SUPABASE_KEY}`, apikey: SUPABASE_KEY });

async function ensureBucket() {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, { headers: sbHeaders() });
  if (res.ok) {
    const bucket = await res.json();
    if (!bucket.public) {
      const upd = await fetch(`${SUPABASE_URL}/storage/v1/bucket/${BUCKET}`, {
        method: "PUT",
        headers: { ...sbHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ public: true }),
      });
      if (!upd.ok) fail(`Bucket "${BUCKET}" is private and could not be made public: ${await upd.text()}`);
      console.log(`Made bucket "${BUCKET}" public.`);
    }
    return;
  }
  const create = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...sbHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  });
  if (!create.ok) fail(`Could not create bucket "${BUCKET}": ${await create.text()}`);
  console.log(`Created public bucket "${BUCKET}".`);
}

async function uploadToSupabase(key, body, contentType) {
  const res = await fetchWithRetry(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`, {
    method: "POST",
    headers: { ...sbHeaders(), "Content-Type": contentType, "x-upsert": "true", "Cache-Control": "max-age=31536000" },
    body,
  });
  if (!res.ok) throw new Error(`Supabase upload failed (${res.status}): ${await res.text()}`);
}

let sharpModule;
async function ensureSharp() {
  if (!sharpModule) {
    try {
      sharpModule = (await import("sharp")).default;
    } catch (error) {
      fail(`Compression requires "sharp", which failed to load: ${error.message || error}`);
    }
  }
  return sharpModule;
}

async function compressImage(buffer, sourceContentType) {
  const sharp = await ensureSharp();
  const compressed = await sharp(buffer, { animated: true })
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 5 })
    .toBuffer();
  if (sourceContentType === "image/webp" && compressed.length >= buffer.length) {
    return buffer;
  }
  return compressed;
}

function isCacheHit(existing) {
  if (!existing?.newUrl || existing.bucket !== BUCKET || existing.supabaseUrl !== SUPABASE_URL) return false;
  const isRasterImage = existing.contentType?.startsWith("image/") && !existing.contentType?.includes("svg");
  if (COMPRESS && isRasterImage && !existing.compressed) return false;
  return true;
}

// ---------- main flows ----------

async function migrateAsset(url, map) {
  if (isCacheHit(map[url])) return { url, status: "cached" };
  const res = await fetchWithRetry(url);
  if (!res.ok) return { url, status: "failed", error: `download HTTP ${res.status}` };
  let body = Buffer.from(await res.arrayBuffer());
  let contentType = (res.headers.get("content-type") || "application/octet-stream").split(";")[0].trim().toLowerCase();
  const originalBytes = body.length;
  const isImage = contentType.startsWith("image/") && !contentType.includes("svg");
  const compressed = Boolean(COMPRESS && isImage);
  if (compressed) {
    body = await compressImage(body, contentType);
    contentType = "image/webp";
  }
  const key = storageKeyFor(url, compressed);
  await uploadToSupabase(key, body, contentType);
  map[url] = { newUrl: publicUrl(key), key, bucket: BUCKET, supabaseUrl: SUPABASE_URL, contentType, compressed, originalBytes, bytes: body.length, migratedAt: new Date().toISOString() };
  return { url, status: "uploaded", originalBytes, bytes: body.length };
}

async function measureSizes(urls) {
  let total = 0;
  const failed = [];
  await pool(urls, 8, async (url) => {
    try {
      const res = await fetchWithRetry(url, { method: "HEAD" });
      if (!res.ok) return failed.push({ url, status: res.status });
      total += Number(res.headers.get("content-length") || 0);
    } catch (error) {
      failed.push({ url, status: String(error.message || error) });
    }
  });
  return { total, failed };
}

async function rollback(db, file) {
  const backup = JSON.parse(fs.readFileSync(file, "utf8"), reviveIds);
  console.log(`Restoring ${backup.docs.length} documents from ${file}${APPLY ? "" : " (dry run, add --apply to write)"}`);
  for (const entry of backup.docs) {
    if (APPLY) await db.collection(entry.collection).updateOne({ _id: entry._id }, { $set: entry.fields });
  }
  for (const f of backup.files || []) {
    console.log(`  restore ${f.file}`);
    if (APPLY) fs.writeFileSync(f.file, f.content);
  }
  console.log(APPLY ? "✔ Rollback complete." : "Dry run only.");
}

// Preserve ObjectId _ids through JSON backup files.
function serializeId(id) {
  return id && id._bsontype === "ObjectId" ? { $oid: id.toHexString() } : id;
}
function reviveIds(key, value) {
  if (key === "_id" && value && typeof value === "object" && value.$oid) return new ObjectId(value.$oid);
  return value;
}

async function main() {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const db = client.db(MONGODB_DB);
  try {
    if (ROLLBACK) return await rollback(db, ROLLBACK);
    if (LIST_NON_SUPABASE) {
      const docs = await db.collection("items").find({}, { projection: { _id: 0, name: 1, is_available: 1, image_url: 1 } }).toArray();
      const nonSb = docs.filter((d) => !String(d.image_url || "").includes("supabase.co"));
      console.log(`Total items: ${docs.length} | On Supabase: ${docs.length - nonSb.length} | Not on Supabase: ${nonSb.length}\n`);
      console.table(nonSb.map((d) => ({ name: d.name, active: d.is_available !== false, image_url: d.image_url || "(empty)" })));
      return;
    }

    console.log(`Mode: ${APPLY ? "APPLY" : "DRY RUN"}${COMPRESS ? ` · compress to WebP ≤${MAX_WIDTH}px q${QUALITY}` : ""} · collections: ${COLLECTIONS ? COLLECTIONS.join(",") : "ALL"} · database "${MONGODB_DB}"\n`);
    const { hits, perCollection, urls: dbUrls } = await scanDatabase(db);
    const { files, urls: fileUrls } = scanRepoFiles();
    const allUrls = [...new Set([...dbUrls, ...fileUrls])];
    const map = loadMap();
    const alreadyMapped = allUrls.filter((u) => isCacheHit(map[u])).length;

    console.log("Cloudinary references found:");
    for (const [name, s] of Object.entries(perCollection)) console.log(`  ${name.padEnd(20)} ${String(s.docs).padStart(5)} docs  ${String(s.refs).padStart(5)} refs`);
    for (const f of files) console.log(`  ${f.file.padEnd(20)} ${String(f.count).padStart(5)} refs (repo file)`);
    console.log(`  unique URLs: ${allUrls.length} (${alreadyMapped} already in map)\n`);

    if (allUrls.length === 0) {
      console.log("Nothing to migrate.");
      return;
    }

    if (!APPLY) {
      if (SIZE_CHECK && allUrls.length) {
        console.log("Measuring sizes (HEAD requests)…");
        const { total, failed } = await measureSizes(allUrls);
        console.log(`  uncompressed total size: ${fmt(total)} of the 1 GB Supabase free tier (${((total / FREE_TIER_BYTES) * 100).toFixed(1)}%)`);
        if (total > FREE_TIER_BYTES * 0.8) {
          console.log(COMPRESS ? "  ℹ Compression to WebP (≤800px) is enabled and will reduce upload size during --apply." : "  ⚠ Over 80% of the free tier. Re-run without --no-compress.");
        }
        if (failed.length) {
          console.log(`  ⚠ ${failed.length} URLs could not be reached:`);
          failed.slice(0, 20).forEach((f) => console.log(`     ${f.status}  ${f.url}`));
        }
      }
      fs.mkdirSync(OUT_DIR, { recursive: true });
      const plan = path.join(OUT_DIR, "dry-run-plan.json");
      fs.writeFileSync(plan, JSON.stringify({ perCollection, files, urls: allUrls.map((u) => ({ url: u, key: storageKeyFor(u, COMPRESS) })) }, null, 2) + "\n");
      console.log(`\nDry run only. Plan written to ${path.relative(process.cwd(), plan)}. Add --apply to migrate.`);
      return;
    }

    if (COMPRESS) await ensureSharp();
    await ensureBucket();

    console.log(`Uploading ${allUrls.length - alreadyMapped} assets to bucket "${BUCKET}"…`);
    let done = 0;
    const results = await pool(allUrls, CONCURRENCY, async (url) => {
      let r;
      try {
        r = await migrateAsset(url, map);
      } catch (error) {
        r = { url, status: "failed", error: String(error.message || error) };
      }
      done++;
      if (r.status !== "cached") {
        saveMap(map); // persist progress after every upload
        console.log(`  [${done}/${allUrls.length}] ${r.status}${r.bytes ? ` ${fmt(r.originalBytes)} → ${fmt(r.bytes)}` : ""}${r.error ? ` ${r.error}` : ""}  ${url}`);
      }
      return r;
    });
    saveMap(map);
    const failed = results.filter((r) => r.status === "failed");
    const uploadedBytes = Object.values(map).reduce((s, m) => s + (m.bytes || 0), 0);
    console.log(`  uploaded ${results.filter((r) => r.status === "uploaded").length}, reused ${results.filter((r) => r.status === "cached").length}, failed ${failed.length} · bucket total ≈ ${fmt(uploadedBytes)}\n`);

    // Backup every field we are about to change, before any write.
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const backupFile = path.join(OUT_DIR, `backup-${ts}.json`);
    const updates = hits
      .map((h) => ({ ...h, next: Object.fromEntries(Object.entries(h.fields).map(([k, v]) => [k, replaceUrls(v, map)])) }))
      .filter((h) => JSON.stringify(h.next) !== JSON.stringify(h.fields));
    const fileUpdates = files.map(({ file }) => {
      const content = fs.readFileSync(file, "utf8");
      return { file, content, next: content.replace(CLOUDINARY_RE, (u) => map[u]?.newUrl ?? u) };
    }).filter((f) => f.next !== f.content);
    fs.writeFileSync(backupFile, JSON.stringify({
      createdAt: new Date().toISOString(),
      database: MONGODB_DB,
      docs: updates.map((u) => ({ collection: u.collection, _id: serializeId(u._id), fields: u.fields })),
      files: fileUpdates.map(({ file, content }) => ({ file, content })),
    }, null, 2) + "\n");
    console.log(`Backup of ${updates.length} documents + ${fileUpdates.length} files written to ${path.relative(process.cwd(), backupFile)}`);

    for (const u of updates) await db.collection(u.collection).updateOne({ _id: u._id }, { $set: u.next });
    for (const f of fileUpdates) fs.writeFileSync(f.file, f.next);
    console.log(`✔ Rewrote URLs in ${updates.length} documents and ${fileUpdates.length} repo files.`);

    const remaining = (await scanDatabase(db)).urls.size;
    const scopeLabel = COLLECTIONS ? COLLECTIONS.join(", ") : "MongoDB";
    console.log(remaining ? `⚠ ${remaining} Cloudinary URLs remain in ${scopeLabel} (failed downloads). Fix and re-run; finished ones are skipped.` : `✔ No Cloudinary URLs left in ${scopeLabel}.`);
    if (failed.length) process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main().catch((error) => fail(error.stack || String(error)));
