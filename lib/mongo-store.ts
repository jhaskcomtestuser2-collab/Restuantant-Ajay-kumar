import { randomUUID } from "node:crypto";
import type {
  Invoice, MenuCategory, MenuItem, Order, OrderItem, OrderStatus, Payment, PaymentMethod,
  ReportsSummary, RestaurantSettings, Expense, ExpensePaymentMode, RestaurantTable, SessionStatus, TableSession,
  Coupon, CustomerProfile, CustomerVisit,
  ServiceRequest, ServiceRequestStatus, ServiceRequestType,
  CustomerReview, ReviewStats, MenuItemAddon, DietBreakdown,
  Prebooking, PrebookingPayment, PrebookingStatus,
} from "@/lib/types";
import { getMongoDb } from "@/lib/mongodb";
import { billableOrderStatuses } from "@/lib/billing-session";
import type { Db } from "mongodb";
import { PrebookingValidationError, type ValidatedPrebookingInput } from "@/lib/prebooking";
import { computeReports } from "@/lib/reports";
import { previousRange, resolveDateRange, type DateRangePreset } from "@/lib/report-range";

type OrderDoc = Order & { items: OrderItem[] };
const activeSessionStatuses: SessionStatus[] = ["active", "bill_generated"];
const billableStatuses: OrderStatus[] = [...billableOrderStatuses];
const MAX_ORDER_ITEM_QUANTITY = 99;
/** Amounts within one paisa are treated as equal. */
const MONEY_TOLERANCE = 0.01;

export class BillingIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingIntegrityError";
  }
}

/** The payment already recorded against a session's bill, if any. */
async function findSessionPayment(db: Db, sessionId: string) {
  const invoice = await db.collection<Invoice>("invoices").findOne({ session_id: sessionId }, { projection: { _id: 0 } });
  if (!invoice) return { invoice: null, payment: null };
  const payment = await db.collection<Payment>("payments").findOne({ invoice_id: invoice.id }, { projection: { _id: 0 } });
  return { invoice, payment };
}

/**
 * A session whose bill already has a payment must be closed. If an earlier
 * request crashed half-way (payment saved, session still open), finish closing it.
 */
async function closeSessionAfterPayment(db: Db, session: TableSession, closedAt = new Date().toISOString()) {
  await db.collection<TableSession>("sessions").updateOne(
    { id: session.id, status: { $in: activeSessionStatuses } },
    { $set: { status: "paid", closed_at: closedAt } },
  );
  const otherOpen = await db.collection<TableSession>("sessions").findOne({ table_id: session.table_id, id: { $ne: session.id }, status: { $in: activeSessionStatuses } });
  if (!otherOpen) await db.collection("tables").updateOne({ id: session.table_id }, { $set: { status: "available" } });
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeCustomerPhone(value: unknown) {
  const raw = String(value ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) throw new Error("Enter a valid customer phone number.");
  if (raw.startsWith("+")) return `+${digits}`;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

export function normalizeCustomerName(value: unknown) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!name) throw new Error("Enter the customer name.");
  if (name.length > 80) throw new Error("Customer name must be 80 characters or fewer.");
  return name;
}


const defaultSettings: RestaurantSettings = {
  id: "restaurant-default",
  name: "Z CAFE & RESTRO",
  hotel_name: "Z CAFE & RESTRO",
  tagline: "Fresh food. Easy ordering.",
  logo: "Z",
  address: "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002",
  city: "Patna",
  state: "Bihar",
  pincode: "800002",
  phone: "+91 88093 61802",
  email: "contact@zcaferestro.in",
  gst_number: "10KZPPK2402C1ZU",
  tax_percentage: 5,
  currency: "INR",
  invoice_footer: "Thank you for dining with us! We hope to serve you again soon.",
  opening_hours: "11:00 AM - 11:00 PM",
  opening_time: "11:00",
  closing_time: "23:00",
  is_ordering_enabled: true,
  closed_message: "The kitchen is closed. QR ordering opens tomorrow at 11:00 AM.",
  upi_id: "zcafe@upi",
  kitchen_rush_mode: "normal",
  rush_prep_time_minutes: 15,
  updated_at: new Date().toISOString(),
};

export async function clearAllMockData(db: Db) {
  await Promise.all([
    db.collection("tables").deleteMany({}),
    db.collection("categories").deleteMany({}),
    db.collection("items").deleteMany({}),
    db.collection("sessions").deleteMany({}),
    db.collection("orders").deleteMany({}),
    db.collection("invoices").deleteMany({}),
    db.collection("payments").deleteMany({}),
    db.collection("customer_visits").deleteMany({}),
    db.collection("coupons").deleteMany({}),
  ]);
  await db.collection("customers").updateMany({}, { $set: { total_visits: 0, total_spent: 0 }, $unset: { last_visit_at: "" } });
  await db.collection("counters").updateOne(
    { id: "numbers" },
    { $set: { next_session_number: 1000, next_order_number: 100 } },
    { upsert: true },
  );
}

declare global {
  // eslint-disable-next-line no-var
  var __restaurantStoreInitPromise: Promise<void> | undefined;
}

async function ensureStoreInitialized(db: Db): Promise<void> {
  if (globalThis.__restaurantStoreInitPromise) {
    return globalThis.__restaurantStoreInitPromise;
  }

  globalThis.__restaurantStoreInitPromise = (async () => {
    try {
      // NOTE (BUG-014 Fixed): Never auto-wipe real restaurant menus based on item name heuristics!
      // clearAllMockData is now only invoked explicitly via manager demo reset endpoint.

      const settings = db.collection<RestaurantSettings>("settings");
      const existingSettings = await settings.findOne({});
      if (!existingSettings) {
        await settings.insertOne(defaultSettings);
      } else {
        // Automatically migrate old mock/dummy address or GSTIN to official details
        const shouldUpdateOfficialDetails =
          !existingSettings.address ||
          existingSettings.address.includes("Heritage Boulevard") ||
          existingSettings.address.includes("Bangalore") ||
          existingSettings.gst_number === "29AABCT3518Q1Z4" ||
          !existingSettings.gst_number ||
        existingSettings.name === "ZCafe & Restro" ||
          existingSettings.phone !== "+91 88093 61802";

        if (shouldUpdateOfficialDetails) {
          await settings.updateOne(
            { id: existingSettings.id },
            {
              $set: {
                name: "Z CAFE & RESTRO",
                hotel_name: "Z CAFE & RESTRO",
                phone: "+91 88093 61802",
                address: "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002",
                city: "Patna",
                state: "Bihar",
                pincode: "800002",
                gst_number: "10KZPPK2402C1ZU",
                updated_at: new Date().toISOString(),
              },
            }
          );
          cachedSettings = null;
        }

        // Ensure all critical operational fields exist on settings
        const missing: Partial<RestaurantSettings> = {};
        if (!existingSettings.opening_time) missing.opening_time = defaultSettings.opening_time;
        if (!existingSettings.closing_time) missing.closing_time = defaultSettings.closing_time;
        if (existingSettings.is_ordering_enabled === undefined) missing.is_ordering_enabled = defaultSettings.is_ordering_enabled;
        if (!existingSettings.closed_message) missing.closed_message = defaultSettings.closed_message;
        if (!existingSettings.address && defaultSettings.address) missing.address = defaultSettings.address;
        if (!existingSettings.phone && defaultSettings.phone) missing.phone = defaultSettings.phone;
        if (!existingSettings.email || existingSettings.email !== "contact@zcaferestro.in") missing.email = "contact@zcaferestro.in";
        if (!existingSettings.gst_number && defaultSettings.gst_number) missing.gst_number = defaultSettings.gst_number;
        if (!existingSettings.invoice_footer && defaultSettings.invoice_footer) missing.invoice_footer = defaultSettings.invoice_footer;
        if (!existingSettings.upi_id) missing.upi_id = defaultSettings.upi_id;
        if (!existingSettings.kitchen_rush_mode) missing.kitchen_rush_mode = defaultSettings.kitchen_rush_mode;
        if (!existingSettings.rush_prep_time_minutes) missing.rush_prep_time_minutes = defaultSettings.rush_prep_time_minutes;
        if (Object.keys(missing).length > 0) {
          await settings.updateOne({ id: existingSettings.id }, { $set: missing });
        }
      }

      await db.collection("counters").updateOne(
        { id: "numbers" },
        { $setOnInsert: { id: "numbers", next_session_number: 1000, next_order_number: 100 } },
        { upsert: true },
      );
    } catch (err) {
      console.error("Store bootstrap initialization error:", err);
      globalThis.__restaurantStoreInitPromise = undefined;
    }
  })();

  return globalThis.__restaurantStoreInitPromise;
}

async function database() {
  const db = await getMongoDb();
  await ensureStoreInitialized(db);
  return db;
}

function withTable<T extends { table_id?: string }>(row: T, table?: RestaurantTable) {
  return { ...row, table_number: table?.table_number ?? "Unknown Table" };
}

let cachedSettings: { data: RestaurantSettings; timestamp: number } | null = null;

export async function getSettings(): Promise<RestaurantSettings> {
  if (cachedSettings && Date.now() - cachedSettings.timestamp < 30_000) {
    return cachedSettings.data;
  }
  const db = await database();
  const settings = await db.collection<RestaurantSettings>("settings").findOne({}, { projection: { _id: 0 } });
  const resolved = settings || defaultSettings;
  cachedSettings = { data: resolved, timestamp: Date.now() };
  return resolved;
}

export function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== "string") return null;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?$/i);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function getCurrentTimeMinutes(): number {
  const now = new Date();
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: process.env.RESTAURANT_TIMEZONE || "Asia/Kolkata",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
    return hour * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function isRestaurantOpen(settings?: RestaurantSettings | null): { isOpen: boolean; reason?: string } {
  if (!settings) return { isOpen: true };
  if (settings.is_ordering_enabled === false) {
    return {
      isOpen: false,
      reason: settings.closed_message || "Online QR ordering is currently closed by restaurant management.",
    };
  }

  const openMins = parseTimeToMinutes(settings.opening_time);
  const closeMins = parseTimeToMinutes(settings.closing_time);

  if (openMins !== null && closeMins !== null) {
    const currentMins = getCurrentTimeMinutes();
    let isOpen = false;
    // Closing time check: at closing time (e.g. 23:30) kitchen stops accepting new orders
    if (closeMins >= openMins) {
      isOpen = currentMins >= openMins && currentMins < closeMins;
    } else {
      isOpen = currentMins >= openMins || currentMins < closeMins;
    }

    if (!isOpen) {
      return {
        isOpen: false,
        reason:
          settings.closed_message ||
          `The kitchen is closed right now. Live QR ordering hours are ${settings.opening_time} to ${settings.closing_time}.`,
      };
    }
  }

  return { isOpen: true };
}

export async function updateSettings(updates: Partial<RestaurantSettings>) {
  const db = await database();
  const allowed = [
    "name",
    "hotel_name",
    "tagline",
    "logo",
    "address",
    "city",
    "state",
    "pincode",
    "phone",
    "email",
    "gst_number",
    "fssai_license",
    "tax_percentage",
    "service_charge_percentage",
    "currency",
    "invoice_footer",
    "opening_hours",
    "opening_time",
    "closing_time",
    "is_ordering_enabled",
    "closed_message",
    "room_service_enabled",
    "upi_id",
    "kitchen_rush_mode",
    "rush_prep_time_minutes",
  ];
  const payload: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (!allowed.includes(key) || value === undefined) continue;
    if (key === "tax_percentage") {
      payload[key] = Math.max(0, Number(value) || 0);
    } else if (key === "service_charge_percentage") {
      payload[key] = Math.max(0, Number(value) || 0);
    } else if (key === "rush_prep_time_minutes") {
      payload[key] = Math.max(5, Number(value) || 15);
    } else if (key === "is_ordering_enabled" || key === "room_service_enabled") {
      payload[key] = Boolean(value);
    } else if (typeof value === "string") {
      payload[key] = value.trim();
    } else {
      payload[key] = value;
    }
  }
  await db.collection("settings").updateOne({}, { $set: { ...payload, updated_at: new Date().toISOString() } });
  cachedSettings = null;
  return getSettings();
}

export async function getTables() {
  const db = await database();
  const [tables, sessions] = await Promise.all([
    db.collection<RestaurantTable>("tables").find({}).sort({ table_number: 1 }).toArray(),
    db.collection<TableSession>("sessions").find({ status: { $in: activeSessionStatuses } }).toArray(),
  ]);
  const activeSessionIds = sessions.map((s) => s.id);
  const activeOrders = activeSessionIds.length > 0
    ? await db.collection<OrderDoc>("orders").find({ session_id: { $in: activeSessionIds }, status: { $in: billableStatuses } }).toArray()
    : [];

  return tables.map((table) => {
    const active = sessions.find((session) => session.table_id === table.id);
    const running_total = active
      ? activeOrders.filter((order) => order.session_id === active.id).reduce((sum, order) => sum + order.subtotal, 0)
      : 0;
    return { ...table, active_session: active, running_total };
  });
}

export async function getTableById(id: string) {
  const db = await database();
  return db.collection<RestaurantTable>("tables").findOne({ id }, { projection: { _id: 0 } }) as Promise<RestaurantTable | null>;
}

export async function getTableByToken(token: string) {
  const db = await database();
  const table = await db.collection<RestaurantTable>("tables").findOne({ qr_token: token }, { projection: { _id: 0 } });
  if (!table) return null;
  const active_session = await db.collection<TableSession>("sessions").findOne({ table_id: table.id, status: { $in: activeSessionStatuses } }, { projection: { _id: 0 } });
  return { ...table, active_session };
}

export async function getNewYearOffers() {
  const db = await database();
  const coupons = await db.collection<Coupon>("coupons").find({
    code: { $in: ["NEWYEAR50", "NEWYEAR100", "NEWYEAR150", "NEWYEAR200"] },
    status: { $in: ["active", "scheduled"] },
    discount_type: "fixed",
    customer_phone: { $exists: false },
    customer_id: { $exists: false },
  }).sort({ minimum_order_value: 1 }).toArray();
  const now = Date.now();
  return coupons.flatMap(coupon => {
    if (!coupon.starts_at || !coupon.expires_at || !(Date.parse(coupon.expires_at) > now) ||
        (coupon.max_uses && coupon.used_count >= coupon.max_uses)) return [];
    return [{
      code: coupon.code,
      minimum: coupon.minimum_order_value,
      discount: Math.min(coupon.discount_value, coupon.max_discount_amount || Infinity),
      startsOn: Date.parse(coupon.starts_at) > now
        ? new Date(coupon.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })
        : null,
    }];
  });
}

function normalizeCouponCode(value: unknown) {
  const code = String(value ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,32}$/.test(code)) {
    throw new Error("Enter a valid coupon code.");
  }
  return code;
}

export async function quoteCoupon(codeValue: unknown, subtotalValue: unknown, customerPhone?: string) {
  const db = await database();
  const code = normalizeCouponCode(codeValue);
  const subtotal = Number(subtotalValue);
  if (!Number.isFinite(subtotal) || subtotal <= 0 || subtotal > 10_000_000) {
    throw new Error("Coupon cannot be applied to this order total.");
  }

  const coupon = await db.collection<Coupon>("coupons").findOne({ code }, { projection: { _id: 0 } });
  if (!coupon) throw new Error("Coupon code is invalid.");

  const now = Date.now();
  if (coupon.starts_at && now < Date.parse(coupon.starts_at)) {
    throw new Error(`This coupon starts on ${new Date(coupon.starts_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" })}.`);
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= now) {
    if (coupon.status === "active" || coupon.status === "scheduled") {
      await db.collection<Coupon>("coupons").updateOne(
        { id: coupon.id, status: coupon.status },
        { $set: { status: "expired", updated_at: new Date().toISOString() } },
      );
    }
    throw new Error("This coupon has expired.");
  }
  if (coupon.status === "scheduled" && coupon.starts_at && Date.parse(coupon.starts_at) <= now) {
    coupon.status = "active";
  }
  if (coupon.status !== "active") throw new Error("This coupon is no longer available.");
  if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
    throw new Error("This coupon has reached its redemption limit.");
  }
  if (coupon.customer_phone) {
    if (!customerPhone) throw new Error("Enter the phone number linked to this coupon.");
    if (normalizeCustomerPhone(customerPhone) !== coupon.customer_phone) {
      throw new Error("This coupon is linked to a different phone number.");
    }
  }
  if (subtotal < coupon.minimum_order_value) {
    const amountNeeded = Math.ceil(coupon.minimum_order_value - subtotal);
    throw new Error(`Minimum order ₹${coupon.minimum_order_value} before tax. Add ₹${amountNeeded} more to use this coupon.`);
  }

  const rawDiscount = coupon.discount_type === "percentage"
    ? subtotal * (coupon.discount_value / 100)
    : coupon.discount_value;
  const cappedDiscount = coupon.max_discount_amount
    ? Math.min(rawDiscount, coupon.max_discount_amount)
    : rawDiscount;
  const discount = Math.round(Math.min(subtotal, Math.max(0, cappedDiscount)) * 100) / 100;
  if (discount <= 0) throw new Error("This coupon does not provide a valid discount.");

  return { coupon, discount };
}

async function redeemCoupon(codeValue: unknown, subtotal: number, customerPhone?: string) {
  const db = await database();
  const quote = await quoteCoupon(codeValue, subtotal, customerPhone);
  const nextUsedCount = quote.coupon.used_count + 1;
  const shouldCloseCoupon = Boolean(quote.coupon.customer_phone) ||
    Boolean(quote.coupon.max_uses && nextUsedCount >= quote.coupon.max_uses);
  const redeemed = await db.collection<Coupon>("coupons").findOneAndUpdate(
    {
      id: quote.coupon.id,
      status: { $in: ["active", "scheduled"] },
      used_count: quote.coupon.used_count,
      ...(quote.coupon.starts_at && quote.coupon.expires_at && { expires_at: { $gt: new Date().toISOString() } }),
    },
    {
      $inc: { used_count: 1 },
      $set: {
        status: shouldCloseCoupon ? "used" : "active",
        updated_at: new Date().toISOString(),
      },
    },
    { returnDocument: "after", projection: { _id: 0 } },
  );
  if (!redeemed) throw new Error("This coupon was just redeemed and is no longer available.");
  return quote;
}

async function releaseCouponRedemption(couponId: string) {
  const db = await database();
  const now = new Date().toISOString();
  // Atomic decrement: ensure count never goes below 0 (BUG-016)
  await db.collection<Coupon>("coupons").updateOne(
    { id: couponId, used_count: { $gt: 0 } },
    {
      $inc: { used_count: -1 },
      $set: { status: "active", updated_at: now }
    }
  );
}

export async function createTable(table_number: string, seating_capacity: number, section = "Dining Hall", floor = "Ground Floor") {
  const db = await database();
  const table: RestaurantTable = { id: randomUUID(), table_number: table_number.trim(), seating_capacity: Number(seating_capacity) || 4, section, floor, qr_token: `tab_${table_number.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${randomUUID().slice(0, 6)}`, status: "available", created_at: new Date().toISOString() };
  await db.collection<RestaurantTable>("tables").insertOne(table);
  return table;
}

export async function updateTable(id: string, updates: Partial<RestaurantTable>) {
  const db = await database();
  // BUG-022: Added "qr_token" to allowed fields list so regenerateTableToken works
  const allowed = ["table_number", "seating_capacity", "section", "floor", "is_room_service", "status", "is_ordering_enabled", "qr_token"];
  await db.collection("tables").updateOne({ id }, { $set: Object.fromEntries(Object.entries(updates).filter(([key]) => allowed.includes(key))) });
  const table = await getTableById(id);
  if (!table) throw new Error("Table not found");
  return table;
}

export async function regenerateTableToken(id: string) {
  const table = await getTableById(id);
  if (!table) throw new Error("Table not found");
  const qr_token = `tab_${table.table_number.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${randomUUID().slice(0, 8)}`;
  return updateTable(id, { qr_token });
}

export async function deleteTable(id: string) {
  const db = await database();
  if (await db.collection("sessions").findOne({ table_id: id, status: { $in: activeSessionStatuses } })) throw new Error("Cannot delete table with an active dining session.");
  await db.collection("tables").deleteOne({ id });
  return true;
}

export async function getCategories(onlyActive = false) {
  const db = await database();
  return db.collection<MenuCategory>("categories").find(onlyActive ? { is_active: true } : {}).sort({ display_order: 1 }).project({ _id: 0 }).toArray();
}

export async function createCategory(name: string, display_order?: number) {
  const db = await database();
  const count = await db.collection("categories").countDocuments();
  const category: MenuCategory = { id: randomUUID(), name, display_order: display_order ?? count + 1, is_active: true };
  await db.collection<MenuCategory>("categories").insertOne(category);
  return category;
}

export async function updateCategory(id: string, updates: Partial<MenuCategory>) {
  const db = await database();
  // BUG-021: Filter allowed fields to prevent arbitrary field injection
  const allowed = ["name", "display_order", "is_active"];
  const safeUpdates = Object.fromEntries(Object.entries(updates).filter(([key]) => allowed.includes(key)));
  await db.collection("categories").updateOne({ id }, { $set: safeUpdates });
  const category = await db.collection<MenuCategory>("categories").findOne({ id }, { projection: { _id: 0 } });
  if (!category) throw new Error("Category not found");
  return category;
}

export async function deleteCategory(id: string) {
  const db = await database();
  await db.collection("categories").deleteOne({ id });
  await db.collection("items").deleteMany({ category_id: id });
  return true;
}

export async function getMenuItems(onlyAvailable = false, categoryId?: string) {
  const db = await database();
  const query: Record<string, unknown> = onlyAvailable ? { is_available: true } : {};
  if (categoryId && categoryId !== "all") query.category_id = categoryId;
  return db.collection<MenuItem>("items").find(query).sort({ display_order: 1 }).project({ _id: 0 }).toArray();
}

export async function createMenuItem(data: Omit<MenuItem, "id"> & { is_chef_special?: boolean }) {
  const db = await database();
  const item: MenuItem & { is_chef_special?: boolean } = {
    id: randomUUID(),
    category_id: String(data.category_id),
    name: String(data.name).trim(),
    description: String(data.description || "").trim(),
    price: Math.max(0, Number(data.price) || 0),
    image_url: String(data.image_url || ""),
    is_vegetarian: Boolean(data.is_vegetarian),
    is_available: data.is_available !== false,
    display_order: Number(data.display_order) || 0,
    prep_time_minutes: data.prep_time_minutes ? Number(data.prep_time_minutes) : 15,
    variants: Array.isArray(data.variants) ? data.variants : [],
    addons: Array.isArray(data.addons) ? data.addons : [],
    is_chef_special: Boolean(data.is_chef_special),
  };
  await db.collection<MenuItem>("items").insertOne(item as MenuItem);
  return item;
}

export async function updateMenuItem(id: string, updates: Partial<MenuItem & { is_chef_special?: boolean }>) {
  const db = await database();
  // BUG-020: Filter allowed fields to prevent arbitrary field injection
  const allowed = [
    "category_id",
    "name",
    "description",
    "price",
    "image_url",
    "is_vegetarian",
    "is_available",
    "display_order",
    "prep_time_minutes",
    "variants",
    "addons",
    "is_chef_special",
  ];
  const safeUpdates = Object.fromEntries(Object.entries(updates).filter(([key]) => allowed.includes(key)));
  await db.collection("items").updateOne({ id }, { $set: safeUpdates });
  const item = await db.collection<MenuItem>("items").findOne({ id }, { projection: { _id: 0 } });
  if (!item) throw new Error("Menu item not found");
  return item;
}

export async function deleteMenuItem(id: string) {
  const db = await database();
  await db.collection("items").deleteOne({ id });
  return true;
}

export async function bulkUpdateMenuItemsAvailability(is_available: boolean, category_id?: string) {
  const db = await database();
  const query: Record<string, unknown> = {};
  if (category_id && category_id !== "all") {
    query.category_id = category_id;
  }
  await db.collection("items").updateMany(query, { $set: { is_available } });
  return true;
}

export async function getSessions(limit = 200, range?: { from?: string; to?: string }) {
  const db = await database();
  const query: Record<string, unknown> = {};
  if (range?.from || range?.to) {
    query.opened_at = { ...(range.from ? { $gte: range.from } : {}), ...(range.to ? { $lt: range.to } : {}) };
  }
  const safeLimit = Math.max(1, Math.min(2000, Number(limit) || 200));
  const [sessions, tables] = await Promise.all([
    db.collection<TableSession>("sessions").find(query).sort({ opened_at: -1 }).limit(safeLimit).project({ _id: 0 }).toArray(),
    db.collection<RestaurantTable>("tables").find({}).project({ _id: 0 }).toArray(),
  ]);
  const sessionIds = sessions.map((s) => s.id);
  const orders = sessionIds.length > 0
    ? await db.collection<OrderDoc>("orders").find({ session_id: { $in: sessionIds } }, { projection: { session_id: 1, status: 1, subtotal: 1, _id: 0 } }).toArray()
    : [];
  return sessions.map((session) => ({
    ...session,
    table_number: tables.find((table) => table.id === session.table_id)?.table_number ?? "Unknown Table",
    running_total: orders.filter((order) => order.session_id === session.id && billableStatuses.includes(order.status)).reduce((sum, order) => sum + order.subtotal, 0),
    orders_count: orders.filter((order) => order.session_id === session.id && billableStatuses.includes(order.status)).length
  }));
}

export async function getSessionDetails(id: string) {
  const db = await database();
  const session = await db.collection<TableSession>("sessions").findOne({ id }, { projection: { _id: 0 } });
  if (!session) return null;
  const table = await getTableById(session.table_id);
  const orders = await db.collection<OrderDoc>("orders").find({ session_id: id }).sort({ created_at: 1 }).project({ _id: 0 }).toArray();
  const invoice = await db.collection<Invoice>("invoices").findOne({ session_id: id }, { projection: { _id: 0 } });
  return { ...session, ...withTable(session, table ?? undefined), orders: orders.map((order) => withTable(order, table ?? undefined)), invoice: invoice ?? undefined, orders_count: orders.filter((order) => billableStatuses.includes(order.status)).length, running_total: orders.filter((order) => billableStatuses.includes(order.status)).reduce((sum, order) => sum + order.subtotal, 0) };
}

export async function createCustomerOrder(
  tableToken: string,
  items: {
    menu_item_id: string;
    quantity: number;
    special_instructions?: string;
    selected_variant?: { name: string; price: number };
    selected_addons?: { name: string; price: number }[];
  }[],
  notes?: string,
  customerPhone?: string,
  customerName?: string,
  couponCode?: string,
) {
  const db = await database();
  const settings = await getSettings();
  const openStatus = isRestaurantOpen(settings);
  if (!openStatus.isOpen) {
    throw new Error(openStatus.reason || "The restaurant is currently closed for ordering.");
  }
  const table = await db.collection<RestaurantTable>("tables").findOne({ qr_token: tableToken }, { projection: { _id: 0 } });
  if (!table) throw new Error("Invalid or expired table QR token");
  if (table.is_ordering_enabled === false) {
    throw new Error(`Ordering for ${table.table_number} is currently paused by restaurant staff.`);
  }
  if (!items?.length) throw new Error("Order must contain at least one food item.");
  const now = new Date().toISOString();
  const normalizedPhone = customerPhone ? normalizeCustomerPhone(customerPhone) : undefined;
  const normalizedName = customerName ? normalizeCustomerName(customerName) : undefined;
  if (normalizedPhone && !normalizedName) throw new Error("Enter your name to earn loyalty rewards.");
  if (normalizedName && !normalizedPhone) throw new Error("Enter a phone number to save your name for loyalty rewards.");
  let session: TableSession | null = await db.collection<TableSession>("sessions").findOne({ table_id: table.id, status: { $in: activeSessionStatuses } }, { projection: { _id: 0 } });
  if (session) {
    // Billing safety: never add a new order to a bill that has already been paid.
    const { payment } = await findSessionPayment(db, session.id);
    if (payment) {
      await closeSessionAfterPayment(db, session);
      session = null;
    }
  }
  if (!session) {
    const counter = await db.collection("counters").findOneAndUpdate(
      { id: "numbers" },
      { $inc: { next_session_number: 1 } },
      { returnDocument: "after", upsert: true }
    );
    const number = Number(counter?.next_session_number ?? 1001);
    const newSession: TableSession = { id: randomUUID(), table_id: table.id, session_number: number, status: "active", opened_at: now, closed_at: null, customer_phone: normalizedPhone, customer_name: normalizedName };
    try {
      await db.collection("sessions").insertOne(newSession);
      session = newSession;
    } catch {
      // In case of concurrent creation race, fallback to existing active session
      session = await db.collection<TableSession>("sessions").findOne({ table_id: table.id, status: { $in: activeSessionStatuses } }, { projection: { _id: 0 } });
      if (!session) session = newSession;
    }
    await db.collection("tables").updateOne({ id: table.id }, { $set: { status: "occupied" } });
  }
  if (normalizedPhone && !session.customer_phone) {
    await db.collection<TableSession>("sessions").updateOne({ id: session.id }, { $set: { customer_phone: normalizedPhone, customer_name: normalizedName } });
    session.customer_phone = normalizedPhone;
    session.customer_name = normalizedName;
  }
  if (!session) throw new Error("Unable to create dining session");
  const menuIds = items.map((item) => item.menu_item_id);
  const menuItems = await db.collection<MenuItem>("items").find({ id: { $in: menuIds } }).toArray();
  const categoryIds = [...new Set(menuItems.map((m) => m.category_id).filter(Boolean))];
  const itemCategories = categoryIds.length > 0
    ? await db.collection<MenuCategory>("categories").find({ id: { $in: categoryIds } }).toArray()
    : [];
  const categoryMap = new Map(itemCategories.map((c) => [c.id, c]));

  const createdItems: OrderItem[] = [];
  for (const input of items) {
    const menu = menuItems.find((item) => item.id === input.menu_item_id);
    if (!menu || !menu.is_available) throw new Error("One or more selected dishes are no longer available.");
    const cat = categoryMap.get(menu.category_id);
    if (cat && cat.is_active === false) {
      throw new Error(`The category "${cat.name}" is currently deactivated on the menu.`);
    }
    const quantity = Number(input.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_ITEM_QUANTITY) {
      throw new Error(`Each dish quantity must be between 1 and ${MAX_ORDER_ITEM_QUANTITY}.`);
    }

    const selectedVariant = input.selected_variant
      ? menu.variants?.find((variant) => variant.name === input.selected_variant?.name)
      : undefined;
    if (input.selected_variant && !selectedVariant) {
      throw new Error(`The selected option for ${menu.name} is no longer available.`);
    }

    const requestedAddonNames = [...new Set((input.selected_addons || []).map((addon) => addon.name))];
    const selectedAddons = requestedAddonNames.map((name) => menu.addons?.find((addon) => addon.name === name));
    if (selectedAddons.some((addon) => !addon)) {
      throw new Error(`One or more add-ons for ${menu.name} are no longer available.`);
    }
    const safeAddons = selectedAddons.filter((addon): addon is MenuItemAddon => Boolean(addon));
    const basePrice = selectedVariant?.price ?? menu.price;
    const addonsTotal = safeAddons.reduce((acc, addon) => acc + addon.price, 0);
    const unitPrice = basePrice + addonsTotal;
    const lineTotal = unitPrice * quantity;
    createdItems.push({
      id: randomUUID(),
      order_id: "",
      menu_item_id: menu.id,
      item_name: menu.name,
      unit_price: unitPrice,
      quantity,
      special_instructions: input.special_instructions?.trim().slice(0, 500) || undefined,
      selected_variant: selectedVariant ? { name: selectedVariant.name, price: selectedVariant.price } : undefined,
      selected_addons: safeAddons.length > 0
        ? safeAddons.map((addon) => ({ name: addon.name, price: addon.price }))
        : undefined,
      line_total: lineTotal,
    });
  }
  if (!createdItems.length) throw new Error("No valid menu items found.");
  const counter = await db.collection("counters").findOneAndUpdate({ id: "numbers" }, { $inc: { next_order_number: 1 } }, { returnDocument: "after" });
  const orderNumber = Number(counter?.next_order_number ?? 101);
  const orderId = randomUUID();
  createdItems.forEach((item) => { item.order_id = orderId; });
  const subtotal = createdItems.reduce((sum, item) => sum + item.line_total, 0);
  let couponRedemption: Awaited<ReturnType<typeof redeemCoupon>> | undefined;
  let normalizedCouponCode: string | undefined;
  if (couponCode) {
    normalizedCouponCode = normalizeCouponCode(couponCode);
    const existingCouponOrder = await db.collection<OrderDoc>("orders").findOne({
      session_id: session.id,
      coupon_code: normalizedCouponCode,
      status: { $ne: "rejected" },
    });
    if (existingCouponOrder) throw new Error("This coupon has already been used for this table session.");
    couponRedemption = await redeemCoupon(normalizedCouponCode, subtotal, normalizedPhone || session.customer_phone);
  }
  const order: OrderDoc = {
    id: orderId,
    order_number: orderNumber,
    table_id: table.id,
    session_id: session.id,
    status: "placed",
    notes: notes?.trim().slice(0, 500) || undefined,
    subtotal,
    coupon_id: couponRedemption?.coupon.id,
    coupon_code: normalizedCouponCode,
    discount: couponRedemption?.discount,
    created_at: now,
    updated_at: now,
    items: createdItems,
    table_number: table.table_number,
    customer_phone: normalizedPhone || session.customer_phone,
    customer_name: normalizedName || session.customer_name,
  };
  if (normalizedPhone) await db.collection<CustomerProfile>("customers").updateOne(
    { phone: normalizedPhone },
    { $setOnInsert: { id: randomUUID(), phone: normalizedPhone, total_visits: 0, total_spent: 0, created_at: now, name: normalizedName }, $set: { updated_at: now } },
    { upsert: true },
  );
  try {
    await db.collection<OrderDoc>("orders").insertOne(order);
  } catch (error) {
    if (couponRedemption) await releaseCouponRedemption(couponRedemption.coupon.id);
    throw error;
  }
  return { order, session, table };
}

export async function getOrders(filter?: {
  status?: OrderStatus | "active_kitchen" | "pending_approval";
  table_id?: string;
  session_id?: string;
  limit?: number;
  skip?: number;
  /** Inclusive UTC ISO lower bound on created_at */
  from?: string;
  /** Exclusive UTC ISO upper bound on created_at */
  to?: string;
}) {
  const db = await database();
  const query: Record<string, unknown> = {};
  if (filter?.from || filter?.to) {
    query.created_at = { ...(filter.from ? { $gte: filter.from } : {}), ...(filter.to ? { $lt: filter.to } : {}) };
  }
  if (filter?.table_id) query.table_id = filter.table_id;
  if (filter?.session_id) query.session_id = filter.session_id;
  if (filter?.status === "active_kitchen") query.status = { $in: ["accepted", "sent_to_kitchen", "preparing", "ready"] };
  else if (filter?.status === "pending_approval") query.status = "placed";
  else if (filter?.status) query.status = filter.status;

  const limit = Math.max(1, Math.min(5000, Number(filter?.limit) || 1000));
  const skip = Math.max(0, Number(filter?.skip) || 0);
  return db.collection<OrderDoc>("orders").find(query).sort({ created_at: -1 }).skip(skip).limit(limit).project({ _id: 0 }).toArray();
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const db = await database();
  const currentOrder = await db.collection<OrderDoc>("orders").findOne({ id: orderId }, { projection: { _id: 0 } });
  if (!currentOrder) throw new Error("Order not found");
  if (currentOrder.status === "rejected" && status !== "rejected") {
    throw new Error("Rejected orders cannot be reopened.");
  }
  if (status === "rejected" && currentOrder.status !== "rejected") {
    const { payment } = await findSessionPayment(db, currentOrder.session_id);
    if (payment) throw new BillingIntegrityError("This order is on a bill that is already paid, so it cannot be rejected.");
  }

  const now = new Date().toISOString();
  const shouldReleaseCoupon = status === "rejected" &&
    Boolean(currentOrder.coupon_id) &&
    !currentOrder.coupon_released_at;
  const updateResult = shouldReleaseCoupon
    ? await db.collection<OrderDoc>("orders").updateOne(
      { id: orderId, coupon_released_at: { $exists: false } },
      { $set: { status, updated_at: now, coupon_released_at: now, discount: 0 } },
    )
    : await db.collection<OrderDoc>("orders").updateOne(
      { id: orderId },
      { $set: { status, updated_at: now, ...(status === "rejected" ? { discount: 0 } : {}) } },
    );
  if (shouldReleaseCoupon && updateResult.modifiedCount === 1 && currentOrder.coupon_id) {
    try {
      await releaseCouponRedemption(currentOrder.coupon_id);
    } catch (error) {
      await db.collection<OrderDoc>("orders").updateOne(
        { id: orderId, coupon_released_at: now },
        { $unset: { coupon_released_at: "" } },
      );
      throw error;
    }
  }
  const order = await db.collection<OrderDoc>("orders").findOne({ id: orderId }, { projection: { _id: 0 } });
  if (!order) throw new Error("Order not found");
  return order;
}

export async function updateOrderItems(orderId: string, requestedItems: { menu_item_id: string; quantity: number; order_item_id?: string }[]) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0 || requestedItems.length > 50) {
    throw new Error("An order must contain between 1 and 50 items.");
  }
  const db = await database();
  const order = await db.collection<OrderDoc>("orders").findOne({ id: orderId }, { projection: { _id: 0 } });
  if (!order) throw new Error("Order not found");
  if (order.status === "rejected" || order.status === "completed") throw new Error("This order can no longer be edited.");
  const session = await db.collection<TableSession>("sessions").findOne({ id: order.session_id }, { projection: { _id: 0 } });
  if (!session || session.status !== "active") throw new Error("Order items can only be edited before bill generation.");
  if ((await findSessionPayment(db, session.id)).payment) throw new BillingIntegrityError("This bill is already paid and locked. Order items cannot be changed.");

  const existingById = new Map(order.items.map((item) => [item.id, item]));
  const requestedKeys = new Set<string>();
  const newMenuIds = new Set<string>();
  for (const item of requestedItems) {
    const menuItemId = String(item?.menu_item_id || "");
    const quantity = Number(item?.quantity);
    if (!menuItemId || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_ITEM_QUANTITY) {
      throw new Error(`Each item quantity must be between 1 and ${MAX_ORDER_ITEM_QUANTITY}.`);
    }
    const existing = item.order_item_id ? existingById.get(String(item.order_item_id)) : undefined;
    if (item.order_item_id && (!existing || existing.menu_item_id !== menuItemId)) throw new Error("Invalid order item.");
    const key = existing ? existing.id : `new:${menuItemId}`;
    if (requestedKeys.has(key)) throw new Error("Duplicate order items are not allowed.");
    requestedKeys.add(key);
    if (!existing) newMenuIds.add(menuItemId);
  }

  const menuIds = [...newMenuIds];
  const menuItems = menuIds.length ? await db.collection<MenuItem>("items").find({ id: { $in: menuIds }, is_available: true }).toArray() : [];
  if (menuItems.length !== menuIds.length) throw new Error("One or more selected menu items are unavailable.");
  const updatedItems: OrderItem[] = requestedItems.map((item) => {
    const menuItemId = String(item.menu_item_id);
    const quantity = Number(item.quantity);
    const existing = item.order_item_id ? existingById.get(String(item.order_item_id)) : undefined;
    if (existing) return { ...existing, quantity, line_total: existing.unit_price * quantity };
    const menuItem = menuItems.find((item) => item.id === menuItemId)!;
    return { id: randomUUID(), order_id: order.id, menu_item_id: menuItem.id, item_name: menuItem.name, unit_price: menuItem.price, quantity, line_total: menuItem.price * quantity };
  });
  const subtotal = updatedItems.reduce((sum, item) => sum + item.line_total, 0);
  const now = new Date().toISOString();
  await db.collection<OrderDoc>("orders").updateOne({ id: orderId }, { $set: { items: updatedItems, subtotal, updated_at: now } });
  const updatedOrder = await db.collection<OrderDoc>("orders").findOne({ id: orderId }, { projection: { _id: 0 } });
  if (!updatedOrder) throw new Error("Order not found");
  return updatedOrder;
}

export type BillActor = { id?: string; name?: string };

export async function generateBill(sessionId: string, discount = 0, pdfUrl?: string, actor?: BillActor) {
  const db = await database();
  const session = await db.collection<TableSession>("sessions").findOne({ id: sessionId }, { projection: { _id: 0 } });
  if (!session) throw new Error("Session not found");
  const alreadyPaid = await findSessionPayment(db, sessionId);
  if (alreadyPaid.payment) {
    throw new BillingIntegrityError(`Bill ${alreadyPaid.invoice?.invoice_number ?? ""} is already paid (₹${Number(alreadyPaid.payment.amount).toFixed(2)} by ${alreadyPaid.payment.method}) and is locked. It cannot be edited.`);
  }
  const table = await getTableById(session.table_id);
  if (!table) throw new Error("Table not found for session");
  const orders = await db.collection<OrderDoc>("orders").find({ session_id: sessionId, status: { $in: billableStatuses } }).toArray();
  if (!orders.length) throw new Error("This dining session has no billable orders. Add and accept an order before generating a bill.");
  const itemMap = new Map<string, { item_name: string; unit_price: number; quantity: number; line_total: number }>();
  orders.flatMap((order) => order.items).forEach((item) => {
    let displayName = item.item_name;
    if (item.selected_variant) {
      const variantSuffix = ` (${item.selected_variant.name})`;
      if (!displayName.endsWith(variantSuffix)) displayName += variantSuffix;
    }
    if (item.selected_addons && item.selected_addons.length > 0) {
      displayName += ` (+${item.selected_addons.map((a) => a.name).join(", ")})`;
    }
    const key = `${displayName}_${item.unit_price}`;
    const existing = itemMap.get(key);
    if (existing) {
      existing.quantity += item.quantity;
      existing.line_total += item.line_total;
    } else {
      itemMap.set(key, { item_name: displayName, unit_price: item.unit_price, quantity: item.quantity, line_total: item.line_total });
    }
  });
  const subtotal = [...itemMap.values()].reduce((sum, item) => sum + item.line_total, 0);
  const settings = await getSettings();
  const couponDiscount = orders.reduce((sum, order) => sum + (Number(order.discount) || 0), 0);
  const manualDiscount = Math.max(0, Number(discount) || 0);
  const totalDiscount = couponDiscount + manualDiscount;

  // BUG-028 Fix: Tax is calculated on taxable amount after discount
  const taxableAmount = Math.max(0, subtotal - totalDiscount);
  const taxRate = (settings.tax_percentage || 5) / 100;
  const tax = Math.round(taxableAmount * taxRate * 100) / 100;

  // BUG-035 Fix: Service charge applied if configured
  const serviceChargeRate = Math.max(0, Number(settings.service_charge_percentage || 0)) / 100;
  const serviceCharge = Math.round(taxableAmount * serviceChargeRate * 100) / 100;

  const grand_total = Math.max(0, Math.round((taxableAmount + tax + serviceCharge) * 100) / 100);

  const existing = await db.collection<Invoice>("invoices").findOne({ session_id: sessionId }, { projection: { _id: 0 } });
  // BUG-029 Fix: Collision-free invoice number format
  const invoiceNumber = existing?.invoice_number ?? `INV-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;

  // BUG-012 Fix: Preserve initial generated_at and track revision count
  const invoice: Invoice = {
    id: existing?.id ?? randomUUID(),
    invoice_number: invoiceNumber,
    session_id: sessionId,
    table_id: table.id,
    table_number: table.table_number,
    subtotal,
    tax,
    service_charge: serviceCharge,
    discount: totalDiscount,
    grand_total,
    generated_at: existing?.generated_at ?? new Date().toISOString(),
    pdf_url: pdfUrl || existing?.pdf_url,
    public_token: existing?.public_token ?? randomUUID().replace(/-/g, ""),
    items: [...itemMap.values()],
    revisions_count: (existing?.revisions_count ?? 0) + (existing ? 1 : 0),
    revision_log: [
      ...(existing?.revision_log ?? []),
      {
        at: new Date().toISOString(),
        by: actor?.name || actor?.id || "staff",
        action: (existing ? "edited" : "created") as "created" | "edited",
        previous_total: existing?.grand_total ?? null,
        new_total: grand_total,
        discount: totalDiscount,
      },
    ].slice(-50),
  };
  await db.collection<Invoice>("invoices").replaceOne({ session_id: sessionId }, invoice, { upsert: true });
  await db.collection("sessions").updateOne({ id: sessionId }, { $set: { status: "bill_generated" } });
  await db.collection("tables").updateOne({ id: table.id }, { $set: { status: "bill_generated" } });
  return { invoice, session: { ...session, status: "bill_generated" as SessionStatus }, table: { ...table, status: "bill_generated" as const } };
}

export async function settlePayment(sessionId: string, method: PaymentMethod, discount = 0, pdfUrl?: string, actor?: BillActor) {
  const db = await database();
  const existingSession = await db.collection<TableSession>("sessions").findOne({ id: sessionId }, { projection: { _id: 0 } });
  if (!existingSession) throw new Error("Session not found");

  // A payment may already exist (double click, retry, or an earlier request that crashed half-way).
  const prior = await findSessionPayment(db, sessionId);
  if (prior.invoice && prior.payment) {
    const balance = Math.round((Number(prior.invoice.grand_total) - Number(prior.payment.amount)) * 100) / 100;
    if (Math.abs(balance) > MONEY_TOLERANCE) {
      throw new BillingIntegrityError(
        `Bill ${prior.invoice.invoice_number} total is ₹${Number(prior.invoice.grand_total).toFixed(2)} but only ₹${Number(prior.payment.amount).toFixed(2)} was received. Balance due ₹${balance.toFixed(2)}. The bill was NOT marked paid.`,
      );
    }
    // Same amount already received: just make sure the table is closed.
    await closeSessionAfterPayment(db, existingSession);
    const existingTable = await getTableById(existingSession.table_id);
    return {
      invoice: prior.invoice,
      payment: prior.payment,
      session: { ...existingSession, status: "paid" as SessionStatus, closed_at: existingSession.closed_at ?? new Date().toISOString() },
      table: existingTable ? { ...existingTable, status: "available" as const } : null,
    };
  }
  if (existingSession.status === "paid" || existingSession.status === "closed" || existingSession.status === "cancelled") {
    throw new BillingIntegrityError("This table session is already closed. Open the latest session for this table instead.");
  }

  const result = await generateBill(sessionId, discount, pdfUrl, actor);
  const payment: Payment = { id: randomUUID(), invoice_id: result.invoice.id, method, amount: result.invoice.grand_total, paid_at: new Date().toISOString(), recorded_by: actor?.name || actor?.id };
  try {
    await db.collection<Payment>("payments").insertOne(payment);
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    const alreadyPaid = await db.collection<Payment>("payments").findOne({ invoice_id: result.invoice.id }, { projection: { _id: 0 } });
    if (!alreadyPaid) throw error;
    if (Math.abs(Number(alreadyPaid.amount) - Number(result.invoice.grand_total)) > MONEY_TOLERANCE) {
      throw new BillingIntegrityError(`Another payment of ₹${Number(alreadyPaid.amount).toFixed(2)} was already recorded for this bill (total ₹${Number(result.invoice.grand_total).toFixed(2)}). The bill was NOT marked paid.`);
    }
    await closeSessionAfterPayment(db, result.session);
    return { invoice: result.invoice, payment: alreadyPaid, session: { ...result.session, status: "paid" as SessionStatus, closed_at: new Date().toISOString() }, table: { ...result.table, status: "available" as const } };
  }
  const closedAt = new Date().toISOString();
  await closeSessionAfterPayment(db, result.session, closedAt);
  // BUG-013 Fix: Only mark accepted/billable kitchen orders as completed (never unapproved placed orders)
  await db.collection("orders").updateMany({ session_id: sessionId, status: { $in: billableStatuses } }, { $set: { status: "completed", updated_at: closedAt } });
  await recordCustomerVisit(sessionId, payment.id, payment.amount);
  return { invoice: result.invoice, payment, session: { ...result.session, status: "paid" as SessionStatus, closed_at: closedAt }, table: { ...result.table, status: "available" as const } };
}

/**
 * Read-only health check for the admin page: bills whose payment does not match
 * the bill total, tables left open for hours, and open sessions that are already paid.
 */
export async function getBillingHealth(openHoursThreshold = 4) {
  const db = await database();
  const [invoices, payments, openSessions, tables] = await Promise.all([
    db.collection<Invoice>("invoices").find({}, { projection: { _id: 0, items: 0 } }).sort({ generated_at: -1 }).limit(5000).toArray(),
    db.collection<Payment>("payments").find({}, { projection: { _id: 0 } }).sort({ paid_at: -1 }).limit(10000).toArray(),
    db.collection<TableSession>("sessions").find({ status: { $in: activeSessionStatuses } }, { projection: { _id: 0 } }).toArray(),
    db.collection<RestaurantTable>("tables").find({}, { projection: { _id: 0, id: 1, table_number: 1 } }).toArray(),
  ]);
  const paymentByInvoice = new Map(payments.map((p) => [p.invoice_id, p]));
  const invoiceBySession = new Map(invoices.map((inv) => [inv.session_id, inv]));
  const tableName = (id: string) => tables.find((t) => t.id === id)?.table_number ?? "Unknown table";

  const mismatched = invoices
    .filter((inv) => {
      const p = paymentByInvoice.get(inv.id);
      return p && Math.abs(Number(p.amount) - Number(inv.grand_total)) > MONEY_TOLERANCE;
    })
    .map((inv) => {
      const p = paymentByInvoice.get(inv.id)!;
      return {
        invoice_id: inv.id,
        invoice_number: inv.invoice_number,
        session_id: inv.session_id,
        table_number: inv.table_number,
        grand_total: Number(inv.grand_total),
        paid_amount: Number(p.amount),
        balance: Math.round((Number(inv.grand_total) - Number(p.amount)) * 100) / 100,
        method: p.method,
        paid_at: p.paid_at,
        revisions_count: inv.revisions_count ?? 0,
      };
    });

  const now = Date.now();
  const longOpen = openSessions
    .filter((s) => now - new Date(s.opened_at).getTime() > openHoursThreshold * 3600_000)
    .map((s) => ({ session_id: s.id, session_number: s.session_number, table_number: tableName(s.table_id), opened_at: s.opened_at, hours_open: Math.round(((now - new Date(s.opened_at).getTime()) / 3600_000) * 10) / 10, status: s.status }));

  const paidButOpen = openSessions
    .filter((s) => {
      const inv = invoiceBySession.get(s.id);
      return inv && paymentByInvoice.has(inv.id);
    })
    .map((s) => ({ session_id: s.id, session_number: s.session_number, table_number: tableName(s.table_id), opened_at: s.opened_at }));

  return { mismatched, long_open: longOpen, paid_but_open: paidButOpen, open_hours_threshold: openHoursThreshold, checked_at: new Date().toISOString() };
}

export async function closeUnbillableSession(sessionId: string) {
  const db = await database();
  const session = await db.collection<TableSession>("sessions").findOne({ id: sessionId }, { projection: { _id: 0 } });
  if (!session) throw new Error("Session not found");
  if (!activeSessionStatuses.includes(session.status)) throw new Error("Only an active or bill-generated dining session can be closed without payment.");

  const billableOrder = await db.collection<OrderDoc>("orders").findOne({
    session_id: sessionId,
    status: { $in: billableStatuses },
  }, { projection: { _id: 0, id: 1 } });
  if (billableOrder) throw new Error("This session has billable orders and must be settled through payment.");

  const closedAt = new Date().toISOString();
  const closeResult = await db.collection<TableSession>("sessions").updateOne(
    { id: sessionId, status: { $in: activeSessionStatuses } },
    { $set: { status: "closed", closed_at: closedAt } },
  );
  if (closeResult.modifiedCount !== 1) throw new Error("This session was changed by another request. Refresh and try again.");
  await db.collection<RestaurantTable>("tables").updateOne({ id: session.table_id }, { $set: { status: "available" } });
  return { session: { ...session, status: "closed" as SessionStatus, closed_at: closedAt } };
}

async function recordCustomerVisit(sessionId: string, paymentId: string, amount: number) {
  const db = await database();
  const session = await db.collection<TableSession>("sessions").findOne({ id: sessionId }, { projection: { _id: 0 } });
  if (!session?.customer_phone) return null;
  const phone = normalizeCustomerPhone(session.customer_phone);

  // BUG-015 Fix: Prevent double-incrementing visit count on retry
  const existingVisit = await db.collection<CustomerVisit>("customer_visits").findOne({ session_id: sessionId });
  if (existingVisit) {
    const existingCustomer = await db.collection<CustomerProfile>("customers").findOne({ phone }, { projection: { _id: 0 } });
    if (existingCustomer) return existingCustomer;
  }

  const customerProfile = await db.collection<CustomerProfile>("customers").findOneAndUpdate(
    { phone },
    { $setOnInsert: { id: randomUUID(), phone, name: session.customer_name, total_visits: 0, total_spent: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } },
    { upsert: true, returnDocument: "after", projection: { _id: 0 } },
  );
  if (!customerProfile) return null;
  const visitNumber = customerProfile.total_visits + 1;
  const visit: CustomerVisit = { id: randomUUID(), customer_id: customerProfile.id, phone, session_id: sessionId, payment_id: paymentId, amount, visit_number: visitNumber, visited_at: new Date().toISOString() };
  try {
    await db.collection<CustomerVisit>("customer_visits").insertOne(visit);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return customerProfile;
    throw error;
  }
  const profileUpdates: Record<string, string> = { last_visit_at: visit.visited_at, updated_at: visit.visited_at };
  if (!customerProfile.name && session.customer_name) profileUpdates.name = session.customer_name;
  await db.collection<CustomerProfile>("customers").updateOne({ id: customerProfile.id }, { $inc: { total_visits: 1, total_spent: amount }, $set: profileUpdates });
  if ([3, 5, 10].includes(visit.visit_number)) {
    // BUG-031 Fix: 8-char crypto random string to avoid duplicate code collision
    const code = `VISIT${visit.visit_number}-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
    await db.collection<Coupon>("coupons").insertOne({ id: randomUUID(), code, title: `${visit.visit_number} visit reward`, discount_type: visit.visit_number >= 10 ? "fixed" : "percentage", discount_value: visit.visit_number >= 10 ? 500 : visit.visit_number === 5 ? 15 : 10, minimum_order_value: 0, used_count: 0, status: "active", customer_id: customerProfile.id, customer_phone: phone, expires_at: new Date(Date.now() + 30 * 86400000).toISOString(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  }
  return customerProfile;
}

export async function getCustomers(search?: string) {
  const db = await database();
  // BUG-001 Fix: Escape regex special characters to prevent regex injection and ReDoS
  const trimmed = search?.trim() || "";
  const phoneSearch = trimmed.replace(/\D/g, "");
  const nameSearch = escapeRegex(trimmed);
  const query = trimmed ? {
    $or: [
      ...(phoneSearch ? [{ phone: { $regex: phoneSearch, $options: "i" } }] : []),
      { name: { $regex: nameSearch, $options: "i" } }
    ]
  } : {};
  return db.collection<CustomerProfile>("customers").find(query).sort({ last_visit_at: -1, created_at: -1 }).limit(500).project({ _id: 0 }).toArray();
}

export async function updateCustomer(id: string, name: string) {
  const db = await database();
  await db.collection<CustomerProfile>("customers").updateOne({ id }, { $set: { name: name.trim().slice(0, 80), updated_at: new Date().toISOString() } });
  return db.collection<CustomerProfile>("customers").findOne({ id }, { projection: { _id: 0 } });
}

export async function getCoupons(status?: string) {
  const db = await database();
  const validStatus = status && ["active", "used", "expired", "disabled"].includes(status) ? status as Coupon["status"] : undefined;
  return db.collection<Coupon>("coupons").find(validStatus ? { status: validStatus } : {}).sort({ created_at: -1 }).limit(500).project({ _id: 0 }).toArray();
}

export async function createCoupon(input: Pick<Coupon, "title" | "discount_type" | "discount_value" | "minimum_order_value" | "max_uses" | "expires_at" | "customer_phone"> & { code?: string; max_discount_amount?: number }) {
  const db = await database();
  const now = new Date().toISOString();
  const phone = input.customer_phone ? normalizeCustomerPhone(input.customer_phone) : undefined;
  const customCode = input.code?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const code = customCode && customCode.length >= 2 ? customCode : `SAVE-${randomUUID().slice(0, 6).toUpperCase()}`;

  const coupon: Coupon = {
    id: randomUUID(),
    code,
    title: input.title.trim().slice(0, 100),
    discount_type: input.discount_type,
    discount_value: Math.max(0, Number(input.discount_value) || 0),
    minimum_order_value: Math.max(0, Number(input.minimum_order_value) || 0),
    max_discount_amount: input.max_discount_amount ? Math.max(1, Number(input.max_discount_amount)) : undefined,
    max_uses: input.max_uses ? Math.max(1, Number(input.max_uses)) : undefined,
    used_count: 0,
    status: "active",
    customer_phone: phone,
    expires_at: input.expires_at || undefined,
    created_at: now,
    updated_at: now,
  };
  if (phone) coupon.customer_id = (await db.collection<CustomerProfile>("customers").findOne({ phone }, { projection: { id: 1 } }))?.id;
  await db.collection<Coupon>("coupons").insertOne(coupon);
  return coupon;
}

export async function updateCouponStatus(id: string, status: "active" | "disabled") {
  const db = await database();
  await db.collection<Coupon>("coupons").updateOne({ id }, { $set: { status, updated_at: new Date().toISOString() } });
  return db.collection<Coupon>("coupons").findOne({ id }, { projection: { _id: 0 } });
}

export async function deleteCoupon(id: string) {
  const db = await database();
  await db.collection<Coupon>("coupons").deleteOne({ id });
  return { success: true };
}

export async function attachInvoiceUrl(invoiceId: string, pdfUrl: string) {
  const db = await database();
  await db.collection<Invoice>("invoices").updateOne({ id: invoiceId }, { $set: { pdf_url: pdfUrl } });
  return db.collection<Invoice>("invoices").findOne({ id: invoiceId }, { projection: { _id: 0 } });
}

export async function updateSessionCustomerPhone(sessionId: string, customerPhone: unknown) {
  const phone = normalizeCustomerPhone(customerPhone);
  const db = await database();
  const result = await db.collection<TableSession>("sessions").findOneAndUpdate(
    { id: sessionId },
    { $set: { customer_phone: phone } },
    { returnDocument: "after", projection: { _id: 0 } },
  );
  if (!result) throw new Error("Dining session not found.");
  return result;
}

export async function getInvoiceByPublicToken(token: string) {
  if (!/^[a-f0-9]{32}$/i.test(token)) return null;
  const db = await database();
  const invoice = await db.collection<Invoice>("invoices").findOne(
    { public_token: token },
    { projection: { _id: 0 } },
  );
  if (!invoice) return null;
  const [settings, payment] = await Promise.all([
    getSettings(),
    db.collection<Payment>("payments").findOne({ invoice_id: invoice.id }, { projection: { _id: 0 } }),
  ]);
  return { invoice, settings, payment };
}

export async function ensureInvoicePublicToken(invoice: Invoice): Promise<Invoice> {
  if (invoice.public_token) return invoice;
  const db = await database();
  const invoices = db.collection<Invoice>("invoices");
  const updated = await invoices.findOneAndUpdate(
    { id: invoice.id, public_token: { $exists: false } },
    { $set: { public_token: randomUUID().replace(/-/g, "") } },
    { returnDocument: "after", projection: { _id: 0 } },
  );
  const result = updated ?? await invoices.findOne({ id: invoice.id }, { projection: { _id: 0 } });
  if (!result?.public_token) throw new Error("Could not create a public link for this bill.");
  return result;
}

const REPORT_ROW_LIMIT = 50000;

export async function getReports(
  preset: DateRangePreset = "today",
  customRange?: { startDate?: string; endDate?: string }
): Promise<ReportsSummary> {
  const db = await database();
  const range = resolveDateRange(preset, customRange);
  const prevRange = previousRange(range);

  // All timestamps are stored as UTC ISO strings, so string comparison on the
  // IST-aligned UTC boundaries is exact.
  const window = (field: string, r: { start: Date | null; end: Date | null }) => r.start && r.end
    ? { [field]: { $gte: r.start.toISOString(), $lt: r.end.toISOString() } }
    : {};

  const [orders, payments, tables, generatedInvoices, categories, items, openSessions] = await Promise.all([
    db.collection<OrderDoc>("orders").find(window("created_at", range), { projection: { _id: 0 } }).sort({ created_at: -1 }).limit(REPORT_ROW_LIMIT).toArray(),
    db.collection<Payment>("payments").find(window("paid_at", range), { projection: { _id: 0 } }).sort({ paid_at: -1 }).limit(REPORT_ROW_LIMIT).toArray(),
    db.collection<RestaurantTable>("tables").find({}, { projection: { _id: 0 } }).toArray(),
    db.collection<Invoice>("invoices").find(window("generated_at", range), { projection: { _id: 0, id: 1, generated_at: 1 } }).limit(REPORT_ROW_LIMIT).toArray(),
    db.collection<MenuCategory>("categories").find({}, { projection: { _id: 0 } }).toArray(),
    db.collection<MenuItem>("items").find({}, { projection: { _id: 0 } }).toArray(),
    db.collection<TableSession>("sessions").find({ status: { $in: activeSessionStatuses } }, { projection: { _id: 0, id: 1 } }).toArray(),
  ]);

  const paidInvoiceIds = [...new Set(payments.map((payment) => payment.invoice_id))];
  const generatedIds = generatedInvoices.map((invoice) => invoice.id);
  const openSessionIds = openSessions.map((session) => session.id);

  const [paidInvoices, generatedPaid, openOrders, prevOrders, prevPayments] = await Promise.all([
    paidInvoiceIds.length ? db.collection<Invoice>("invoices").find({ id: { $in: paidInvoiceIds } }, { projection: { _id: 0, items: 0 } }).toArray() : Promise.resolve([] as Invoice[]),
    generatedIds.length ? db.collection<Payment>("payments").find({ invoice_id: { $in: generatedIds } }, { projection: { _id: 0, invoice_id: 1 } }).toArray() : Promise.resolve([] as Payment[]),
    openSessionIds.length ? db.collection<OrderDoc>("orders").find({ session_id: { $in: openSessionIds }, status: { $in: billableStatuses } }, { projection: { _id: 0, subtotal: 1 } }).toArray() : Promise.resolve([] as OrderDoc[]),
    prevRange ? db.collection<OrderDoc>("orders").find(window("created_at", prevRange), { projection: { _id: 0, status: 1, subtotal: 1 } }).limit(REPORT_ROW_LIMIT).toArray() : Promise.resolve(null),
    prevRange ? db.collection<Payment>("payments").find(window("paid_at", prevRange), { projection: { _id: 0, amount: 1 } }).limit(REPORT_ROW_LIMIT).toArray() : Promise.resolve(null),
  ]);

  const expenseQuery = range.startKey && range.endKey ? { date: { $gte: range.startKey, $lte: range.endKey } } : {};
  const expenses = await db.collection<Expense>("expenses").find(expenseQuery, { projection: { _id: 0, amount: 1, category: 1 } }).limit(REPORT_ROW_LIMIT).toArray();

  return computeReports({
    expenses: expenses as Expense[],
    range,
    orders: orders as Order[],
    payments,
    paidInvoices: paidInvoices as Invoice[],
    generatedInvoices: generatedInvoices as Invoice[],
    generatedInvoicePaidIds: new Set(generatedPaid.map((payment) => payment.invoice_id)),
    tables: tables as RestaurantTable[],
    categories: categories as MenuCategory[],
    items: items as MenuItem[],
    previous: prevOrders && prevPayments ? { orders: prevOrders as Order[], payments: prevPayments as Payment[] } : null,
    openSessions: { count: openSessions.length, amount: openOrders.reduce((sum, order) => sum + (Number(order.subtotal) || 0), 0) },
    truncated: orders.length >= REPORT_ROW_LIMIT || payments.length >= REPORT_ROW_LIMIT,
  });
}

export async function resetDemoDatabase() {
  const db = await database();
  await clearAllMockData(db);
  return { tables: [] };
}

// ---------------------------------------------------------------------------
// SERVICE REQUESTS (Calling Waiter / Water / Cutlery / Bill)
// ---------------------------------------------------------------------------
export async function createServiceRequest(
  tableTokenOrId: string,
  type: ServiceRequestType,
  notes?: string
): Promise<ServiceRequest> {
  const db = await database();
  let table = await db.collection<RestaurantTable>("tables").findOne({ qr_token: tableTokenOrId }, { projection: { _id: 0 } });
  if (!table) {
    table = await db.collection<RestaurantTable>("tables").findOne({ id: tableTokenOrId }, { projection: { _id: 0 } });
  }
  if (!table) throw new Error("Table not found for service request.");

  const request: ServiceRequest = {
    id: randomUUID(),
    table_id: table.id,
    table_number: table.table_number,
    type,
    status: "pending",
    notes: notes?.trim() || undefined,
    created_at: new Date().toISOString(),
    acknowledged_at: null,
    resolved_at: null,
  };

  await db.collection("service_requests").insertOne(request);
  return request;
}

export async function getServiceRequests(filter?: { status?: ServiceRequestStatus | "active"; table_id?: string }): Promise<ServiceRequest[]> {
  const db = await database();
  const query: Record<string, unknown> = {};
  if (filter?.table_id) query.table_id = filter.table_id;
  if (filter?.status === "active") {
    query.status = { $in: ["pending", "acknowledged"] };
  } else if (filter?.status) {
    query.status = filter.status;
  }
  return db
    .collection<ServiceRequest>("service_requests")
    .find(query, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .limit(100)
    .toArray();
}

export async function updateServiceRequestStatus(id: string, status: ServiceRequestStatus): Promise<ServiceRequest> {
  const db = await database();
  const now = new Date().toISOString();
  const updates: Partial<ServiceRequest> = { status };
  if (status === "acknowledged") updates.acknowledged_at = now;
  if (status === "resolved" || status === "cancelled") updates.resolved_at = now;
  await db.collection("service_requests").updateOne({ id }, { $set: updates });
  const updated = await db.collection<ServiceRequest>("service_requests").findOne({ id }, { projection: { _id: 0 } });
  if (!updated) throw new Error("Service request not found.");
  return updated;
}

// ---------------------------------------------------------------------------
// CUSTOMER DINING REVIEWS & RATINGS
// ---------------------------------------------------------------------------
export async function createCustomerReview(data: {
  table_token_or_id: string;
  customer_name?: string;
  customer_phone?: string;
  rating: number;
  tags?: string[];
  comment?: string;
}): Promise<CustomerReview> {
  const db = await database();
  let table = await db.collection<RestaurantTable>("tables").findOne({ qr_token: data.table_token_or_id }, { projection: { _id: 0 } });
  if (!table) {
    table = await db.collection<RestaurantTable>("tables").findOne({ id: data.table_token_or_id }, { projection: { _id: 0 } });
  }
  if (!table) throw new Error("Table not found for review.");

  const activeSession = await db.collection<TableSession>("sessions").findOne(
    { table_id: table.id, status: { $in: activeSessionStatuses } },
    { projection: { _id: 0 } }
  );

  const review: CustomerReview = {
    id: randomUUID(),
    table_id: table.id,
    table_number: table.table_number,
    session_id: activeSession?.id,
    customer_name: data.customer_name?.trim() || undefined,
    customer_phone: data.customer_phone?.trim() || undefined,
    rating: Math.max(1, Math.min(5, Math.round(Number(data.rating) || 5))),
    tags: Array.isArray(data.tags) ? data.tags.filter(Boolean) : [],
    comment: data.comment?.trim() || "",
    created_at: new Date().toISOString(),
  };

  await db.collection("reviews").insertOne(review);
  return review;
}

export async function getCustomerReviews(limit = 100): Promise<CustomerReview[]> {
  const db = await database();
  return db
    .collection<CustomerReview>("reviews")
    .find({}, { projection: { _id: 0 } })
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();
}

export async function getReviewStats(): Promise<ReviewStats> {
  const db = await database();
  const reviews = await db.collection<CustomerReview>("reviews").find({}).project({ _id: 0 }).toArray();
  const total_reviews = reviews.length;
  if (total_reviews === 0) {
    return {
      average_rating: 0,
      total_reviews: 0,
      distribution: { stars_5: 0, stars_4: 0, stars_3: 0, stars_2: 0, stars_1: 0 },
    };
  }
  const rated = reviews.filter((r) => Number(r.rating) >= 1 && Number(r.rating) <= 5);
  const sum = rated.reduce((acc, r) => acc + Number(r.rating), 0);
  const average_rating = rated.length ? Math.round((sum / rated.length) * 10) / 10 : 0;
  const distribution = {
    stars_5: reviews.filter((r) => r.rating === 5).length,
    stars_4: reviews.filter((r) => r.rating === 4).length,
    stars_3: reviews.filter((r) => r.rating === 3).length,
    stars_2: reviews.filter((r) => r.rating === 2).length,
    stars_1: reviews.filter((r) => r.rating === 1).length,
  };
  return { average_rating, total_reviews, distribution };
}

// ---------------------------------------------------------------------------
// EVENT PRE-BOOKINGS
// ---------------------------------------------------------------------------
type PrebookingDocument = Prebooking & { deduplication_key?: string };

export async function createPrebooking(data: ValidatedPrebookingInput): Promise<Prebooking> {
  const db = await database();
  const requestedIds = data.menu_items.map((item) => item.menu_item_id);
  const availableItems = await db
    .collection<MenuItem>("items")
    .find({ id: { $in: requestedIds }, is_available: true }, { projection: { _id: 0, id: 1, name: 1, price: 1 } })
    .toArray();
  const itemsById = new Map(availableItems.map((item) => [item.id, item]));
  if (itemsById.size !== requestedIds.length) {
    throw new PrebookingValidationError("One or more selected menu items are no longer available.");
  }

  const now = new Date().toISOString();
  const deduplicationKey = `${data.customer_phone}:${data.event_at}`;
  const prebooking: PrebookingDocument = {
    id: randomUUID(),
    customer_name: data.customer_name,
    customer_phone: data.customer_phone,
    customer_email: data.customer_email,
    event_type: data.event_type,
    event_at: data.event_at,
    guest_count: data.guest_count,
    menu_items: data.menu_items.map((requested) => {
      const menuItem = itemsById.get(requested.menu_item_id)!;
      return {
        menu_item_id: menuItem.id,
        name: menuItem.name,
        quantity: requested.quantity,
        unit_price: Number(menuItem.price) || 0,
      };
    }),
    menu_notes: data.menu_notes,
    special_requests: data.special_requests,
    status: "pending",
    created_at: now,
    updated_at: now,
    deduplication_key: deduplicationKey,
  };

  try {
    await db.collection<PrebookingDocument>("prebookings").insertOne(prebooking);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new PrebookingValidationError("A booking for this phone number and event time already exists.", 409);
    }
    throw error;
  }
  const publicPrebooking = { ...prebooking };
  delete publicPrebooking.deduplication_key;
  return publicPrebooking;
}

export async function getPrebookings(options?: {
  status?: PrebookingStatus;
  limit?: number;
  before?: string;
}): Promise<Prebooking[]> {
  const db = await database();
  const query: Record<string, unknown> = {};
  if (options?.status) query.status = options.status;
  if (options?.before) query.created_at = { $lt: options.before };
  const limit = Math.min(100, Math.max(1, Math.floor(options?.limit ?? 50)));
  return db
    .collection<PrebookingDocument>("prebookings")
    .find(query, { projection: { _id: 0, deduplication_key: 0 } })
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();
}

const allowedPrebookingTransitions: Record<PrebookingStatus, readonly PrebookingStatus[]> = {
  pending: ["confirmed", "declined", "cancelled"],
  confirmed: ["completed", "cancelled"],
  declined: [],
  cancelled: [],
  completed: [],
};

export async function updatePrebookingStatus(id: string, status: PrebookingStatus): Promise<Prebooking> {
  const db = await database();
  const current = await db.collection<PrebookingDocument>("prebookings").findOne({ id });
  if (!current) throw new PrebookingValidationError("Pre-booking not found.");
  if (!allowedPrebookingTransitions[current.status].includes(status)) {
    throw new PrebookingValidationError(`A ${current.status} booking cannot be changed to ${status}.`);
  }

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { status, updated_at: now };
  if (status === "confirmed") updates.confirmed_at = now;
  if (status === "completed") updates.completed_at = now;
  if (status === "declined" || status === "cancelled") updates.cancelled_at = now;
  const update = status === "declined" || status === "cancelled"
    ? { $set: updates, $unset: { deduplication_key: "" as const } }
    : { $set: updates };
  await db.collection<PrebookingDocument>("prebookings").updateOne({ id, status: current.status }, update);
  const updated = await db.collection<PrebookingDocument>("prebookings").findOne(
    { id },
    { projection: { _id: 0, deduplication_key: 0 } },
  );
  if (!updated) throw new PrebookingValidationError("Pre-booking not found.");
  return updated;
}

export async function recordPrebookingPayment(id: string, input: { amount: unknown; method: PaymentMethod; kind?: "payment" | "refund"; note?: unknown }) {
  const db = await database();
  const booking = await db.collection<PrebookingDocument>("prebookings").findOne({ id }, { projection: { _id: 0, deduplication_key: 0 } });
  if (!booking) throw new PrebookingValidationError("Pre-booking not found.");
  if (booking.status === "declined" || booking.status === "cancelled") throw new PrebookingValidationError("Cancelled bookings cannot accept payments.");
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new PrebookingValidationError("Enter a valid payment amount.");
  const kind = input.kind === "refund" ? "refund" : "payment";
  const subtotal = booking.menu_items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const paid = (booking.payments || []).reduce((sum, item) => sum + (item.kind === "refund" ? -item.amount : item.amount), 0);
  if (kind === "payment" && paid + amount > subtotal) throw new PrebookingValidationError("Payment cannot exceed the remaining booking balance.");
  if (kind === "refund" && amount > paid) throw new PrebookingValidationError("Refund cannot exceed the collected payment amount.");
  const payment: PrebookingPayment = { id: randomUUID(), amount, method: input.method, kind, paid_at: new Date().toISOString(), note: String(input.note || "").trim().slice(0, 200) || undefined };
  await db.collection<PrebookingDocument>("prebookings").updateOne({ id }, { $push: { payments: payment }, $set: { bill_generated_at: booking.bill_generated_at || payment.paid_at, updated_at: payment.paid_at } });
  return db.collection<PrebookingDocument>("prebookings").findOne({ id }, { projection: { _id: 0, deduplication_key: 0 } });
}


// ---------------------------------------------------------------------------
// EXPENSE DESK
// ---------------------------------------------------------------------------
const EXPENSE_MODES: ExpensePaymentMode[] = ["cash", "upi", "card", "bank"];

function cleanText(value: unknown, max: number) {
  const text = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return text ? text.slice(0, max) : undefined;
}

function validateExpenseInput(input: Record<string, unknown>, partial = false) {
  const out: Partial<Expense> = {};
  if (!partial || input.date !== undefined) {
    const date = String(input.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) throw new Error("Choose a valid expense date.");
    out.date = date;
  }
  if (!partial || input.amount !== undefined) {
    const amount = Math.round(Number(input.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) throw new Error("Enter an amount greater than ₹0.");
    out.amount = amount;
  }
  if (!partial || input.category !== undefined) {
    const category = cleanText(input.category, 60);
    if (!category) throw new Error("Choose a category.");
    out.category = category;
  }
  if (!partial || input.payment_mode !== undefined) {
    const mode = String(input.payment_mode ?? "cash") as ExpensePaymentMode;
    if (!EXPENSE_MODES.includes(mode)) throw new Error("Choose how the expense was paid.");
    out.payment_mode = mode;
  }
  if (!partial || input.paid_to !== undefined) out.paid_to = cleanText(input.paid_to, 120);
  if (!partial || input.note !== undefined) out.note = cleanText(input.note, 500);
  if (!partial || input.bill_number !== undefined) out.bill_number = cleanText(input.bill_number, 60);
  return out;
}

export async function getExpenses(range?: { startKey: string | null; endKey: string | null }) {
  const db = await database();
  const query = range?.startKey && range?.endKey ? { date: { $gte: range.startKey, $lte: range.endKey } } : {};
  return db.collection<Expense>("expenses").find(query, { projection: { _id: 0 } }).sort({ date: -1, created_at: -1 }).limit(5000).toArray();
}

export async function createExpense(input: Record<string, unknown>, actor?: BillActor) {
  const db = await database();
  const now = new Date().toISOString();
  const expense: Expense = { id: randomUUID(), ...(validateExpenseInput(input) as Omit<Expense, "id" | "created_at" | "updated_at">), created_at: now, updated_at: now, created_by: actor?.name || actor?.id };
  await db.collection<Expense>("expenses").insertOne(expense);
  return expense;
}

export async function updateExpense(id: string, input: Record<string, unknown>, actor?: BillActor) {
  const db = await database();
  const updates = validateExpenseInput(input, true);
  const result = await db.collection<Expense>("expenses").updateOne({ id }, { $set: { ...updates, updated_at: new Date().toISOString(), updated_by: actor?.name || actor?.id } });
  if (!result.matchedCount) throw new Error("Expense not found.");
  return db.collection<Expense>("expenses").findOne({ id }, { projection: { _id: 0 } });
}

export async function deleteExpense(id: string) {
  const db = await database();
  const result = await db.collection<Expense>("expenses").deleteOne({ id });
  if (!result.deletedCount) throw new Error("Expense not found.");
  return { success: true };
}
