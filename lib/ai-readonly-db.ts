import type { Document, Filter, Sort } from "mongodb";
import { getMongoDb } from "@/lib/mongodb";
import { compileReadQuery, type ReadQuery } from "@/lib/ai-read-query";

/**
 * Explicit allowlist of collections the AI Analyst may read.
 * `users` and `counters` are intentionally excluded so credentials and
 * internal counters can never be queried by the assistant.
 */
export const AI_READONLY_COLLECTIONS = [
  "categories",
  "coupons",
  "customer_visits",
  "customers",
  "expenses",
  "invoices",
  "items",
  "orders",
  "payments",
  "prebookings",
  "reviews",
  "service_requests",
  "sessions",
  "settings",
  "tables",
] as const;

export type AiReadOnlyCollection = (typeof AI_READONLY_COLLECTIONS)[number];

const ALLOWED_SET = new Set<string>(AI_READONLY_COLLECTIONS);
const MAX_READ_LIMIT = 50000;
const QUERY_TIMEOUT_MS = 8000;

function assertReadOnlyCollection(collection: string): asserts collection is AiReadOnlyCollection {
  if (!ALLOWED_SET.has(collection)) {
    throw new Error(`Collection "${collection}" is not accessible in read-only AI mode.`);
  }
}

export interface ReadOnlyFindOptions {
  filter?: Filter<Document>;
  projection?: Record<string, 0 | 1>;
  sort?: Sort;
  limit?: number;
}

/**
 * Strictly read-only database facade for the Admin AI Assistant.
 * Exposes ZERO insert, update, replace, delete, bulkWrite, or DDL methods.
 */
export const aiReadOnlyDb = {
  async report(query: ReadQuery): Promise<Document[]> {
    assertReadOnlyCollection(query.collection);
    const pipeline = compileReadQuery(query);
    const db = await getMongoDb();
    return db.collection(query.collection).aggregate(pipeline, { maxTimeMS: QUERY_TIMEOUT_MS }).toArray();
  },
  async find<T extends Document = Document>(
    collection: AiReadOnlyCollection,
    options: ReadOnlyFindOptions = {},
  ): Promise<T[]> {
    assertReadOnlyCollection(collection);
    const db = await getMongoDb();
    const limit = Math.min(Math.max(1, options.limit ?? 5000), MAX_READ_LIMIT);
    const projection = options.projection
      ? { _id: 0 as const, ...options.projection }
      : { _id: 0 as const };

    let cursor = db
      .collection<T>(collection)
      .find((options.filter ?? {}) as Filter<T>, { projection, maxTimeMS: QUERY_TIMEOUT_MS });

    if (options.sort) cursor = cursor.sort(options.sort);
    cursor = cursor.limit(limit);
    return cursor.toArray() as unknown as Promise<T[]>;
  },

  async findOne<T extends Document = Document>(
    collection: AiReadOnlyCollection,
    filter: Filter<Document> = {},
    projection?: Record<string, 0 | 1>,
  ): Promise<T | null> {
    assertReadOnlyCollection(collection);
    const db = await getMongoDb();
    const safeProjection = projection
      ? { _id: 0 as const, ...projection }
      : { _id: 0 as const };
    return db
      .collection<T>(collection)
      .findOne(filter as Filter<T>, { projection: safeProjection, maxTimeMS: QUERY_TIMEOUT_MS }) as unknown as Promise<T | null>;
  },

  async count(
    collection: AiReadOnlyCollection,
    filter: Filter<Document> = {},
  ): Promise<number> {
    assertReadOnlyCollection(collection);
    const db = await getMongoDb();
    return db
      .collection(collection)
      .countDocuments(filter, { maxTimeMS: QUERY_TIMEOUT_MS });
  },
};

export type AiReadOnlyDb = typeof aiReadOnlyDb;
