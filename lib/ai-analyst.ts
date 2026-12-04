import type { AiReadOnlyCollection, AiReadOnlyDb } from "@/lib/ai-readonly-db";
import { planRestaurantLookup, selectRestaurantFacts } from "@/lib/ai-llm";
import type { ReadQuery } from "@/lib/ai-read-query";
import { computeReports } from "@/lib/reports";
import {
  addDaysToKey,
  istDateKey,
  isValidDateKey,
  previousRange,
  resolveDateRange,
  type DateRangePreset,
  type ResolvedDateRange,
} from "@/lib/report-range";
import type {
  Coupon,
  CustomerProfile,
  CustomerReview,
  CustomerVisit,
  Expense,
  Invoice,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  Payment,
  Prebooking,
  RestaurantSettings,
  RestaurantTable,
  ServiceRequest,
  TableSession,
} from "@/lib/types";

type OrderDoc = Order & { items?: OrderItem[] };

export interface AiMetricCard {
  label: string;
  value: string;
  hint?: string;
  tone?: "emerald" | "amber" | "rose" | "neutral";
}

export interface AiSection {
  title: string;
  summary?: string;
  columns?: string[];
  rows?: string[][];
  bullets?: string[];
}

export interface AiAnalystResponse {
  answer: string;
  periodLabel: string;
  metrics: AiMetricCard[];
  sections: AiSection[];
  followUpQuestions: string[];
  sourcesQueried: AiReadOnlyCollection[];
  readOnlyVerified: true;
  generatedAt: string;
}

export interface AiLivePulse {
  todaySales: number;
  todayExpenses: number;
  todayNet: number;
  todayOrders: number;
  activeTables: number;
  totalTables: number;
  openKitchenOrders: number;
  pendingServiceRequests: number;
  pendingPrebookings: number;
  totalMenuItems: number;
  starterQuestions: string[];
}

const MUTATION_INTENT_RE =
  /\b(delete|remove|drop|erase|truncate|wipe|destroy|update|modify|edit|change\s+price|set\s+price|insert|create\s+order|add\s+item|reset\s+db|clear\s+database)\b/i;

const CATALOG_CACHE_TTL_MS = 15_000;
let catalogCache: {
  expiresAt: number;
  items: MenuItem[];
  categories: MenuCategory[];
  tables: RestaurantTable[];
} | null = null;

async function getCatalogMetadata(db: AiReadOnlyDb) {
  const now = Date.now();
  if (catalogCache && catalogCache.expiresAt > now) {
    return catalogCache;
  }
  const [items, categories, tables] = await Promise.all([
    db.find<MenuItem>("items", {
      projection: { id: 1, name: 1, category_id: 1, price: 1, is_vegetarian: 1, is_available: 1 },
    }),
    db.find<MenuCategory>("categories", {
      projection: { id: 1, name: 1, is_active: 1, display_order: 1 },
    }),
    db.find<RestaurantTable>("tables", {
      projection: { id: 1, table_number: 1, status: 1 },
    }),
  ]);
  catalogCache = {
    expiresAt: now + CATALOG_CACHE_TTL_MS,
    items,
    categories,
    tables,
  };
  return catalogCache;
}

function money(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function inr(value: number): string {
  return `₹${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function detectDateRange(question: string, hasHistoricalIntent: boolean): ResolvedDateRange {
  const q = question.toLowerCase();
  const explicitDates = question.match(/\b\d{4}-\d{2}-\d{2}\b/g)?.filter(isValidDateKey) ?? [];

  if (explicitDates.length >= 2) {
    const sorted = [...explicitDates].sort();
    return resolveDateRange("custom", { startDate: sorted[0], endDate: sorted[1] });
  }
  if (explicitDates.length === 1) {
    return resolveDateRange("custom", { startDate: explicitDates[0], endDate: explicitDates[0] });
  }

  const lastNDays = q.match(/\b(?:last|past)\s+(\d{1,3})\s+days?\b/i);
  if (lastNDays) {
    const n = Math.min(365, Math.max(1, Number(lastNDays[1])));
    const today = istDateKey(new Date());
    return resolveDateRange("custom", { startDate: addDaysToKey(today, -(n - 1)), endDate: today });
  }

  if (/\b(yesterday|kal)\b/i.test(q)) return resolveDateRange("yesterday");
  if (/\b(last month|previous month)\b/i.test(q)) return resolveDateRange("last_month");
  if (/\b(this month|current month|monthly)\b/i.test(q)) return resolveDateRange("month");
  if (/\b(30\s*days|last 30)\b/i.test(q)) return resolveDateRange("30days");
  if (/\b(this week|last 7\s*days|7\s*days|weekly|week)\b/i.test(q)) return resolveDateRange("week");
  if (/\b(all\s*time|overall|lifetime|ever|full history|entire)\b/i.test(q)) return resolveDateRange("all");
  if (/\b(today|aaj|right now|tonight|currently|live)\b/i.test(q)) return resolveDateRange("today");

  const defaultPreset: DateRangePreset = hasHistoricalIntent ? "month" : "today";
  return resolveDateRange(defaultPreset);
}

function timestampFilter(field: string, range: ResolvedDateRange) {
  if (!range.start || !range.end) return {};
  return { [field]: { $gte: range.start.toISOString(), $lt: range.end.toISOString() } };
}

function expenseDateFilter(range: ResolvedDateRange) {
  if (!range.startKey || !range.endKey) return {};
  return { date: { $gte: range.startKey, $lte: range.endKey } };
}

const questionTerms: Record<string, string> = {
  "आज": "today", "कल": "yesterday", "अभी": "currently", "महीने": "month", "महीना": "month",
  "हफ्ते": "week", "हफ़्ते": "week", "दिन": "days", "पिछले": "last", "इस": "this",
  mahine: "month", mahina: "month", hafte: "week", pichle: "last", pichhle: "last", din: "days",
  "बिक्री": "sales", "बिखरी": "sales", bikhri: "sales", bikri: "sales", "सेल": "sales", "सेल्स": "sales", "कमाई": "income", kamai: "income",
  "खर्च": "expenses", "खर्चा": "expenses", kharcha: "expenses", kharch: "expenses",
  "मुनाफा": "profit", "मुनाफ़ा": "profit", munafa: "profit", "प्रॉफिट": "profit",
  "ऑर्डर": "orders", "आर्डर": "orders", "बिल": "bill", "बकाया": "unpaid", bakaya: "unpaid",
  "टेबल": "table", "खाली": "free", khali: "free", "किचन": "kitchen", "व्यस्त": "occupied",
  "ग्राहक": "customer", grahak: "customer", "कस्टमर": "customer", "कूपन": "coupon",
  "मेन्यू": "menu", "मेनू": "menu", "डिश": "dish", "आइटम": "item", "कीमत": "price", keemat: "price",
  "बिका": "sold", "बिकी": "sold", "बिके": "sold", bika: "sold", biki: "sold",
  "सबसे": "sabse", "ज्यादा": "zyada", "ज़्यादा": "zyada", "बुकिंग": "booking",
  "रिव्यू": "review", "रेटिंग": "rating", "रिपोर्ट": "report", "सारांश": "summary",
  "कैश": "cash", "यूपीआई": "upi", "वेज": "veg", "नॉन": "non",
};

function normalizeQuestion(question: string) {
  return question.toLowerCase().normalize("NFC")
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0) - 0x0966))
    .replace(/[\p{L}\p{M}]+/gu, word => Object.hasOwn(questionTerms, word) ? questionTerms[word] : word)
    .replace(/\bnon\s+veg\b/g, "non-veg");
}

function detectIntents(question: string) {
  const q = question.toLowerCase();
  const menuDishes = /\b(dish|dishes|menu|item|items|food|sell|selling|sold|unsold|veg|non-veg|nonveg|vegetarian|category|categories|price|costly|cheap|cheapest|expensive|disabled)\b/i.test(q);
  const liveFloor = /\b(table|tables|floor|occupied|session|kitchen|preparing|ready|waiter|service requests?|water|cutlery|pending orders?)\b/i.test(q);
  const salesProfit = /\b(sale|sales|revenue|income|earn|earning|profit|net|margin|expense|expenses|cost|spend|spending|cash|upi|card|bank|gst|tax|discount|hourly|peak|trend|collection)\b/i.test(q)
    || (!liveFloor && !menuDishes && /\borders?\b/i.test(q));
  const customersCoupons = /\b(customer|customers|vip|repeat|visit|visits|guest|coupon|coupons|promo|voucher|code|phone)\b/i.test(q);
  const invoicesBilling = /\b(invoice|invoices|bill|bills|unpaid|outstanding|due|settled|cancelled|canceled|rejected|revision|inv-)\b/i.test(q);
  const prebookings = /\b(prebook|prebooking|prebookings|pre-book|event|events|birthday|anniversary|corporate|party|booking|bookings|advance)\b/i.test(q);
  const reviews = /\b(review|reviews|rating|ratings|star|stars|feedback|complaint|complaints|comment|comments|bad|low rating)\b/i.test(q);
  const overview = /\b(summary|overview|snapshot|dashboard|report|business|everything)\b/i.test(q);

  const anySpecific =
    salesProfit || menuDishes || liveFloor || customersCoupons || invoicesBilling || prebookings || reviews;

  const isBroad = overview && !anySpecific;
  return {
    salesProfit: salesProfit || isBroad,
    menuDishes: menuDishes || isBroad,
    liveFloor: liveFloor || isBroad,
    customersCoupons: customersCoupons || isBroad,
    invoicesBilling: invoicesBilling || isBroad,
    prebookings: prebookings || isBroad,
    reviews: reviews || isBroad,
    isBroad,
  };
}

export async function getAiLivePulse(db: AiReadOnlyDb): Promise<AiLivePulse> {
  const todayRange = resolveDateRange("today");
  const [payments, expenses, orders, tables, sessions, serviceRequests, prebookings, totalMenuItems] =
    await Promise.all([
      db.find<Payment>("payments", { filter: timestampFilter("paid_at", todayRange) }),
      db.find<Expense>("expenses", { filter: expenseDateFilter(todayRange) }),
      db.find<OrderDoc>("orders", { filter: timestampFilter("created_at", todayRange) }),
      db.find<RestaurantTable>("tables"),
      db.find<TableSession>("sessions", { filter: { status: { $in: ["active", "bill_generated"] } } }),
      db.find<ServiceRequest>("service_requests", { filter: { status: { $in: ["pending", "acknowledged"] } } }),
      db.find<Prebooking>("prebookings", { filter: { status: "pending" } }),
      db.count("items"),
    ]);

  const todaySales = payments.reduce((sum, p) => sum + money(p.amount), 0);
  const todayExpenses = expenses.reduce((sum, e) => sum + money(e.amount), 0);
  const validOrders = orders.filter((o) => o.status !== "rejected");
  const openKitchenOrders = validOrders.filter((o) =>
    ["pending_approval", "accepted", "sent_to_kitchen", "preparing"].includes(o.status),
  ).length;
  const activeSessionTableIds = new Set(sessions.map((s) => s.table_id));
  const activeTables = tables.filter(
    (t) => t.status === "occupied" || activeSessionTableIds.has(t.id),
  ).length;

  return {
    todaySales,
    todayExpenses,
    todayNet: todaySales - todayExpenses,
    todayOrders: validOrders.length,
    activeTables,
    totalTables: tables.length,
    openKitchenOrders,
    pendingServiceRequests: serviceRequests.length,
    pendingPrebookings: prebookings.length,
    totalMenuItems,
    starterQuestions: [
      "Give me today's sales, expenses, net profit & active tables",
      "Top 10 selling dishes, veg vs non-veg split & unsold items this month",
      "Who are my top 5 VIP customers and what coupons are active?",
      "Check pending kitchen orders, service requests & unpaid bills right now",
      "Show upcoming pre-bookings, guest counts & advance payments received",
      "Compare today vs yesterday sales and show low-rated customer reviews",
    ],
  };
}

// During provider outages only accept phrases made entirely of known reporting terms.
// A keyword inside an unrelated question is insufficient to run a lookup.
const localWords = new Set((
  "show give me tell what which who are is was were the of for our my restaurant cafe restro today yesterday aaj kal this last past month week days all time right now currently " +
  "how much many did we make and or in on by with vs most had have has do at from to total count top best highest lowest selling sold " +
  "sales sale revenue income collection expenses expense profit net orders order tables table available occupied free active kitchen pending " +
  "service requests unpaid bills bill payment payments menu dish dishes veg non-veg nonveg items item split unsold zero customers customer vip visits visited coupons reviews " +
  "upcoming pre-bookings bookings guest guests counts advance received check summary compare low-rated ratings price cost cash upi card booking " +
  "ki ka ke kitni kitna kitne hui hua hai hain batao dikhao hamare aajki aur " +
  "की का के कितनी कितना कितने हुई हुआ हुए है हैं बताओ बताइए दिखाओ हमारे अपने में और रेस्टोरेंट रेस्टोरेंट्स रेस्तरां जार्विस"
).split(/\s+/));

// A simple sales total needs only payment amounts in the requested period.
const salesWords = new Set(("sales sale revenue income collection today yesterday aaj kal this month last month " +
  "show tell me give what was is the of for our my restaurant total how much bill " +
  "aajki ki ka kitni kitna hui hai batao रेस्टोरेंट की का के कितनी कितना हुई हुआ है बताओ बताइए हमारे में").split(/\s+/));

function isSalesTotal(text: string) {
  const words = normalizeQuestion(text).match(/[\p{L}\p{M}\d-]+/gu) ?? [];
  return words.some(w => /^(sales|sale|revenue|income|collection)$/.test(w)) && words.every(w => salesWords.has(w));
}

function isLocalLookup(question: string, restaurant: string, dishes: MenuItem[]) {
  let text = normalizeQuestion(question.replaceAll(restaurant, " "));
  for (const dish of dishes) {
    const name = normalizeQuestion(dish.name.trim());
    if (name.length >= 3) text = text.replaceAll(name, " dish ");
  }
  const tokens = text.match(/[\p{L}\p{M}\d-]+/gu) ?? [];
  return Object.values(detectIntents(text)).some(Boolean) && tokens.every(
    token => localWords.has(token) || /^\d+(?:-\d+)*$/.test(token) || /^inv-[a-z0-9-]+$/.test(token),
  );
}

export async function answerAdminQuestion(
  rawQuestion: string,
  db: AiReadOnlyDb,
  previousQuestions: string[] = [],
): Promise<AiAnalystResponse & { modelUsed?: string }> {
  const original = rawQuestion.trim();
  const hindi = /[\u0900-\u097f]/.test(original);
  const sources = new Set<AiReadOnlyCollection>();

  if (MUTATION_INTENT_RE.test(original)) {
    return {
      answer:
        "I operate in strictly **READ-ONLY** mode — I cannot create, update, edit, or delete any records in MongoDB. Please use the Admin Panel tabs (Orders, Menu, Billing, Expense Desk) to make changes, or ask me any analytical question to inspect live data.",
      periodLabel: "Read-Only Guard",
      metrics: [{ label: "Database Access", value: "READ-ONLY", hint: "Writes blocked", tone: "emerald" }],
      sections: [],
      followUpQuestions: [
        "Show today's sales, expenses & net profit",
        "Which tables are occupied and have unpaid bills right now?",
        "Show top 10 selling dishes this month",
      ],
      sourcesQueried: [],
      readOnlyVerified: true,
      generatedAt: new Date().toISOString(),
    };
  }

  const settings = await db.findOne<RestaurantSettings>("settings", {}, { name: 1, hotel_name: 1 });
  const restaurant = settings?.name || settings?.hotel_name || "Z CAFE & RESTRO";
  const periodFollowUp = /^(?:(?:और|aur|and|what about)\s+)?(today|yesterday|aaj|kal)(?:\s+(?:की|का|का भी|ki|ka))?[?।!.]*$/iu.exec(normalizeQuestion(original));
  const lastQuestion = previousQuestions.at(-1) ?? "";
  const directQuestion = periodFollowUp && isSalesTotal(lastQuestion)
    ? `${periodFollowUp[1]} sales` : original;
  const planned = isSalesTotal(directQuestion) ? null : await planRestaurantLookup(original, restaurant, previousQuestions);
  const question = planned?.plan.kind === "lookup" ? planned.plan.question : directQuestion;
  const qLower = normalizeQuestion(question);
  const unsupported = {
    answer: hindi ? `मैं ${restaurant} के रिकॉर्ड से बिक्री, खर्च, ऑर्डर, टेबल और मेन्यू जैसे सवालों का जवाब दे सकता हूँ।`
      : `I can answer questions about ${restaurant}'s own records, including sales, expenses, orders, tables and menu items.`,
    periodLabel: "", metrics: [], sections: [], followUpQuestions: [], sourcesQueried: [],
    readOnlyVerified: true as const, generatedAt: new Date().toISOString(),
  };
  if (planned?.plan.kind === "query") {
    const q = planned.plan.query;
    const rows = await db.report(q);
    if (!rows.length && !q.groupBy && (q.operation === "sum" || q.operation === "count")) rows.push({ value: 0 });
    const columns = q.operation === "list" ? q.fields : [...(q.groupBy ? [q.groupBy] : []), q.operation];
    const values = rows.map(row => q.operation === "list"
      ? q.fields.map(f => String(row[f.replaceAll(".", "_")] ?? "—"))
      : [...(q.groupBy ? [String(row.group ?? "—")] : []), String(row.value ?? "—")]);
    const periodLabel = q.period ? (q.period.start === q.period.end ? q.period.start : `${q.period.start} – ${q.period.end}`) : "";
    const operations = hindi
      ? { list: "", count: "संख्या", sum: "कुल", avg: "औसत", min: "न्यूनतम", max: "अधिकतम" }
      : { list: "", count: "Count", sum: "Total", avg: "Average", min: "Minimum", max: "Maximum" };
    const scope = q.filters.filter(f => f.op === "eq" || f.op === "contains").map(f => String(f.value)).join(", ");
    const metric = [scope, q.collection, operations[q.operation], q.valueField].filter(Boolean).join(" ").replaceAll("_", " ");
    const text = values.map(row => q.operation === "list"
      ? row.map((v, i) => `${columns[i].replaceAll("_", " ")}: ${v}`).join(", ") : row.join(": ")).join("; ");
    return {
      answer: text ? `${metric}${periodLabel ? " (" + periodLabel + ")" : ""}: ${text}.`
        : hindi ? "इन शर्तों से मेल खाता कोई रिकॉर्ड नहीं मिला।" : "No records matched those filters.",
      periodLabel, metrics: [], sections: [{ title: metric, columns, rows: values }], sourcesQueried: [q.collection],
      followUpQuestions: [], readOnlyVerified: true, generatedAt: new Date().toISOString(), modelUsed: planned.model,
    };
  }
  if (planned?.plan.kind === "unsupported") return unsupported;
  const intents = detectIntents(qLower);
  const highestHint = /\b(highest|max|maximum|biggest|largest|sabse|zyada|jyada|top)\b/i.test(qLower);
  const historicalHint = (/\b(top|best|worst|unsold|vip|repeat|customer|coupon|review|month|week|all)\b/i.test(qLower) || highestHint) &&
    !/\btoday|aaj|right now|tonight\b/i.test(qLower);
  const range = detectDateRange(qLower, historicalHint);
  const periodLabel = range.label;

  if (isSalesTotal(question)) {
    const q: ReadQuery = { collection: "payments", operation: "sum", valueField: "amount", fields: [], filters: [],
      limit: 1, direction: "desc", ...(range.startKey && range.endKey ? { period: { field: "paid_at", start: range.startKey, end: range.endKey } } : {}) };
    const [row] = await db.report(q);
    const amount = inr(money(row?.value));
    return {
      answer: hindi ? `${restaurant} में ${periodLabel} की बिल बिक्री ${amount} रही।`
        : `Bill sales at ${restaurant} for ${periodLabel} totaled ${amount}.`,
      periodLabel, metrics: [{ label: "Bill sales", value: amount }], sections: [],
      followUpQuestions: ["Show expenses for today", "Show yesterday's sales"],
      sourcesQueried: ["settings", "payments"], readOnlyVerified: true, generatedAt: new Date().toISOString(), modelUsed: planned?.model,
    };
  }

  const { items: allItems, categories: allCategories, tables: allTables } = await getCatalogMetadata(db);
  if (!planned && !isLocalLookup(directQuestion, restaurant, allItems)) return unsupported;
  const metrics: AiMetricCard[] = [];
  const sections: AiSection[] = [];
  const summaryParts: string[] = [];
  const followUps: string[] = [];

  sources.add("items");
  sources.add("categories");
  sources.add("tables");
  sources.add("settings");

  // Match any specific dishes mentioned in the question
  const matchedDishes = allItems.filter((item) => {
    const name = item.name.trim().toLowerCase();
    return name.length >= 3 && question.toLowerCase().includes(name);
  });

  // Match specific invoice number (INV-...)
  const invoiceMatch = question.match(/\bINV-[A-Z0-9-]+\b/i)?.[0];
  // Match specific table number ("table 4", "t-04", "t4")
  const tableMatch = qLower.match(/\btable\s*#?\s*([a-z]*\d+[a-z0-9-]*)\b/i)?.[1];
  // Match phone number fragment (6+ digits)
  const phoneDigitsMatch = question.match(/\b\d{6,15}\b/)?.[0];

  if (!Object.values(intents).some(Boolean) && !matchedDishes.length && !invoiceMatch && !phoneDigitsMatch) {
    return unsupported;
  }

  // --- 1. SALES, EXPENSES, PROFIT & TRENDS ---
  if (intents.salesProfit) {
    const prevRange = previousRange(range);
    const [orders, payments, generatedInvoices, expenses, openSessions, prebookings] = await Promise.all([
      db.find<OrderDoc>("orders", {
        filter: timestampFilter("created_at", range),
        projection: { id: 1, status: 1, subtotal: 1, created_at: 1, table_id: 1, table_number: 1, items: 1, order_number: 1 },
      }),
      db.find<Payment>("payments", {
        filter: timestampFilter("paid_at", range),
        projection: { id: 1, invoice_id: 1, method: 1, amount: 1, paid_at: 1 },
      }),
      db.find<Invoice>("invoices", {
        filter: timestampFilter("generated_at", range),
        projection: { id: 1, tax: 1, discount: 1, grand_total: 1, service_charge: 1, generated_at: 1 },
      }),
      db.find<Expense>("expenses", {
        filter: expenseDateFilter(range),
        projection: { amount: 1, category: 1, payment_mode: 1, date: 1 },
      }),
      db.find<TableSession>("sessions", {
        filter: { status: { $in: ["active", "bill_generated"] } },
        projection: { id: 1, running_total: 1 },
      }),
      db.find<Prebooking>("prebookings", {
        filter: { "payments.0": { $exists: true } },
        projection: { payments: 1 },
      }),
    ]);
    sources.add("orders");
    sources.add("payments");
    sources.add("invoices");
    sources.add("expenses");
    sources.add("sessions");
    sources.add("prebookings");

    const paidInvoiceIds = [...new Set(payments.map((p) => p.invoice_id))];
    const paidInvoices = paidInvoiceIds.length
      ? await db.find<Invoice>("invoices", { filter: { id: { $in: paidInvoiceIds } } })
      : [];

    const genIds = generatedInvoices.map((inv) => inv.id);
    const genPaid = genIds.length
      ? await db.find<Payment>("payments", { filter: { invoice_id: { $in: genIds } }, projection: { invoice_id: 1 } })
      : [];

    let previousData: { orders: Pick<Order, "status" | "subtotal">[]; payments: Pick<Payment, "amount">[] } | null = null;
    if (prevRange) {
      const [prevOrders, prevPayments] = await Promise.all([
        db.find<OrderDoc>("orders", { filter: timestampFilter("created_at", prevRange), projection: { status: 1, subtotal: 1 } }),
        db.find<Payment>("payments", { filter: timestampFilter("paid_at", prevRange), projection: { amount: 1 } }),
      ]);
      previousData = { orders: prevOrders, payments: prevPayments };
    }

    const report = computeReports({
      range,
      orders,
      payments,
      paidInvoices,
      generatedInvoices,
      generatedInvoicePaidIds: new Set(genPaid.map((p) => p.invoice_id)),
      tables: allTables,
      categories: allCategories,
      items: allItems,
      previous: previousData,
      openSessions: {
        count: openSessions.length,
        amount: openSessions.reduce((s, x) => s + money(x.running_total), 0),
      },
      expenses,
    });

    // Include event prebooking payments received inside the same period
    let prebookingNetInPeriod = 0;
    for (const pb of prebookings) {
      for (const p of pb.payments ?? []) {
        const ts = new Date(p.paid_at).getTime();
        const inRange = !range.start || !range.end || (ts >= range.start.getTime() && ts < range.end.getTime());
        if (inRange) {
          prebookingNetInPeriod += p.kind === "refund" ? -money(p.amount) : money(p.amount);
        }
      }
    }

    const expByMode = { cash: 0, upi: 0, card: 0, bank: 0 };
    for (const e of expenses) {
      expByMode[e.payment_mode] = (expByMode[e.payment_mode] || 0) + money(e.amount);
    }

    const totalCollected = report.today_sales;
    const totalExpenses = report.expenses?.total ?? 0;
    const netProfit = totalCollected - totalExpenses;
    const combinedInflowWithEvents = totalCollected + prebookingNetInPeriod;

    metrics.push(
      { label: `Bill Sales (${periodLabel})`, value: inr(totalCollected), hint: `${report.paid_bills_count ?? 0} paid bills • ${report.today_orders} valid orders`, tone: "emerald" },
      { label: `Expenses (${periodLabel})`, value: inr(totalExpenses), hint: `${expenses.length} entries recorded`, tone: totalExpenses > 0 ? "amber" : "neutral" },
      { label: `Net After Expenses`, value: inr(netProfit), hint: prebookingNetInPeriod ? `+ ${inr(prebookingNetInPeriod)} event payments` : "Collected minus expenses", tone: netProfit >= 0 ? "emerald" : "rose" },
    );

    const financialTopics = [
      { matches: /\b(sale|sales|revenue|collection|income|earning)\b/.test(qLower), text: hindi ? `${periodLabel} की बिल बिक्री ${inr(totalCollected)} रही।` : `Bill sales for ${periodLabel}: ${inr(totalCollected)}.` },
      { matches: /\b(expense|expenses|spend|spending)\b/.test(qLower), text: hindi ? `${periodLabel} का खर्च ${inr(totalExpenses)} रहा।` : `Expenses for ${periodLabel}: ${inr(totalExpenses)}.` },
      { matches: /\b(profit|net)\b/.test(qLower), text: hindi ? `${periodLabel} में खर्च घटाने के बाद ${inr(netProfit)} बचे।` : `Net after expenses for ${periodLabel}: ${inr(netProfit)}.` },
      { matches: /\borders?\b/.test(qLower), text: `Valid orders for ${periodLabel}: ${report.today_orders}.` },
    ].filter(topic => topic.matches);
    if (financialTopics.length && !intents.isBroad && !/\b(compare|trend|cash|upi|card|bank|tax|gst|discount|peak|hourly)\b/.test(qLower)) {
      summaryParts.push(...financialTopics.map(topic => topic.text));
    } else summaryParts.push(
      `For **${periodLabel}**, ${settings?.name || "Z CAFE & RESTRO"} collected **${inr(totalCollected)}** across **${report.paid_bills_count ?? 0}** paid bills (${report.today_orders} valid orders, avg order **${inr(report.average_order_value)}**). Expenses totaled **${inr(totalExpenses)}**, leaving a net balance of **${inr(netProfit)}**${prebookingNetInPeriod ? ` (or **${inr(combinedInflowWithEvents - totalExpenses)}** including **${inr(prebookingNetInPeriod)}** in event pre-booking payments)` : ""}.`,
    );

    sections.push({
      title: "Sales vs Expenses by Payment Mode",
      columns: ["Mode", "Bill Inflow", "Expense Outflow", "Net Balance"],
      rows: [
        ["Cash", inr(report.payment_methods.cash), inr(expByMode.cash), inr(report.payment_methods.cash - expByMode.cash)],
        ["UPI", inr(report.payment_methods.upi), inr(expByMode.upi), inr(report.payment_methods.upi - expByMode.upi)],
        ["Card", inr(report.payment_methods.card), inr(expByMode.card), inr(report.payment_methods.card - expByMode.card)],
        ["Bank Transfer", "₹0", inr(expByMode.bank), inr(-expByMode.bank)],
      ],
    });

    if (report.expenses && report.expenses.by_category.length > 0) {
      sections.push({
        title: "Top Expense Categories",
        columns: ["Category", "Entries", "Total Spent"],
        rows: report.expenses.by_category.slice(0, 6).map((c) => [c.category, String(c.count), inr(c.amount)]),
      });
    }

    if (report.comparison) {
      const diff = totalCollected - report.comparison.collected;
      const pct = report.comparison.collected > 0 ? ((diff / report.comparison.collected) * 100).toFixed(1) : null;
      sections.push({
        title: `Period Comparison (${report.comparison.label})`,
        bullets: [
          `Collected: ${inr(totalCollected)} vs ${inr(report.comparison.collected)} (${diff >= 0 ? "+" : ""}${inr(diff)}${pct ? `, ${diff >= 0 ? "+" : ""}${pct}%` : ""})`,
          `Valid Orders: ${report.today_orders} vs ${report.comparison.orders}`,
          `Tax Collected: ${inr(report.tax_and_discounts?.total_tax_collected ?? 0)} | Discounts Given: ${inr(report.tax_and_discounts?.total_discount_given ?? 0)}`,
        ],
      });
    }

    if (/peak|hour|busy|time/i.test(qLower) && report.hourly_sales) {
      const busiest = [...report.hourly_sales].filter((h) => h.orders_count > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
      if (busiest.length) {
        sections.push({
          title: "Peak Hours (IST)",
          columns: ["Hour", "Orders", "Order Value"],
          rows: busiest.map((h) => [h.label, String(h.orders_count), inr(h.revenue)]),
        });
      }
    }

    followUps.push("Break down today's sales by category & veg vs non-veg");
  }

  // --- 2. MENU, DISH PERFORMANCE & SPECIFIC DISH LOOKUP ---
  if (intents.menuDishes || matchedDishes.length > 0) {
    const orders = await db.find<OrderDoc>("orders", { filter: timestampFilter("created_at", range) });
    sources.add("orders");

    const catById = new Map(allCategories.map((c) => [c.id, c.name]));
    const menuById = new Map(allItems.map((i) => [i.id, i]));
    const menuByName = new Map(allItems.map((i) => [i.name.trim().toLowerCase(), i]));

    const soldStats = new Map<string, { name: string; qty: number; revenue: number; isVeg: boolean; category: string }>();
    for (const o of orders) {
      if (o.status === "rejected") continue;
      for (const it of o.items ?? []) {
        const menu = menuById.get(it.menu_item_id) || menuByName.get(it.item_name.trim().toLowerCase());
        const key = menu?.id || it.item_name.trim().toLowerCase();
        const prev = soldStats.get(key) ?? {
          name: menu?.name || it.item_name,
          qty: 0,
          revenue: 0,
          isVeg: menu?.is_vegetarian ?? true,
          category: (menu && catById.get(menu.category_id)) || "Other",
        };
        const qty = Math.max(0, money(it.quantity));
        prev.qty += qty;
        prev.revenue += money(it.line_total) || money(it.unit_price) * qty;
        soldStats.set(key, prev);
      }
    }

    const vegOnly = /\bveg\b|\bvegetarian\b/i.test(qLower) && !/\bnon-?veg\b/i.test(qLower);
    const nonVegOnly = /\bnon-?veg\b/i.test(qLower);
    let dishList = [...soldStats.values()];
    if (vegOnly) dishList = dishList.filter((d) => d.isVeg);
    if (nonVegOnly) dishList = dishList.filter((d) => !d.isVeg);
    dishList.sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);

    if (matchedDishes.length > 0) {
      sections.push({
        title: `Matched Menu Item(s) (${periodLabel})`,
        columns: ["Dish", "Category", "Diet", "Menu Price", "Status", `Sold (${periodLabel})`, "Revenue"],
        rows: matchedDishes.slice(0, 10).map((d) => {
          const stat = soldStats.get(d.id) || soldStats.get(d.name.trim().toLowerCase());
          return [
            d.name,
            catById.get(d.category_id) || "Uncategorized",
            d.is_vegetarian ? "Veg" : "Non-Veg",
            inr(d.price),
            d.is_available ? "Active" : "Deactivated",
            String(stat?.qty ?? 0),
            inr(stat?.revenue ?? 0),
          ];
        }),
      });
      for (const dish of matchedDishes.slice(0, 3)) {
        const stat = soldStats.get(dish.id) || soldStats.get(dish.name.trim().toLowerCase());
        summaryParts.push(/\b(price|cost)\b/.test(qLower)
          ? `${dish.name} costs ${inr(dish.price)}.`
          : `${dish.name}: ${stat?.qty ?? 0} sold in ${periodLabel}, totaling ${inr(stat?.revenue ?? 0)}.`);
      }
    }

    if (dishList.length > 0 && intents.menuDishes) {
      sections.push({
        title: `Top Selling Dishes (${vegOnly ? "Veg · " : nonVegOnly ? "Non-Veg · " : ""}${periodLabel})`,
        columns: ["Dish", "Category", "Diet", "Qty Sold", "Revenue"],
        rows: dishList.slice(0, 10).map((d) => [d.name, d.category, d.isVeg ? "Veg" : "Non-Veg", String(d.qty), inr(d.revenue)]),
      });
      if (!intents.isBroad && !matchedDishes.length && !/unsold|zero|not sold|never/.test(qLower)) {
        const topSummary = dishList
          .slice(0, 3)
          .map((d, idx) => `${idx + 1}. **${d.name}** (${d.qty} sold, ${inr(d.revenue)})`)
          .join(", ");
        summaryParts.push(`Top ${vegOnly ? "veg " : nonVegOnly ? "non-veg " : ""}dishes for **${periodLabel}**: ${topSummary}.`);
      }
    }

    const unsold = allItems.filter((i) => !soldStats.has(i.id) && !soldStats.has(i.name.trim().toLowerCase()));
    const disabled = allItems.filter((i) => !i.is_available);

    if (/unsold|zero|slow|not sold|never/i.test(qLower) || intents.isBroad) {
      if (!intents.isBroad) {
        summaryParts.push(`${unsold.length} dishes had zero orders in ${periodLabel}.${unsold.length ? " Examples: " + unsold.slice(0, 5).map(d => d.name).join(", ") + "." : ""}`);
      }
      sections.push({
        title: `Menu Health (${allItems.length} Total Dishes)`,
        bullets: [
          `Active dishes: ${allItems.length - disabled.length} | Deactivated: ${disabled.length}`,
          `Dishes with 0 orders in ${periodLabel}: ${unsold.length}${unsold.length ? ` (e.g. ${unsold.slice(0, 8).map((u) => u.name).join(", ")}${unsold.length > 8 ? "…" : ""})` : ""}`,
        ],
      });
    }

    const priceMaxMatch = qLower.match(/\b(?:under|below|less than|<=?)\s*(?:rs\.?|₹)?\s*(\d+)\b/);
    const priceMinMatch = qLower.match(/\b(?:above|over|more than|>=?)\s*(?:rs\.?|₹)?\s*(\d+)\b/);
    if (priceMaxMatch || priceMinMatch) {
      const maxP = priceMaxMatch ? Number(priceMaxMatch[1]) : Infinity;
      const minP = priceMinMatch ? Number(priceMinMatch[1]) : 0;
      const filtered = allItems
        .filter((i) => i.price >= minP && i.price <= maxP && (!vegOnly || i.is_vegetarian) && (!nonVegOnly || !i.is_vegetarian))
        .sort((a, b) => a.price - b.price)
        .slice(0, 15);
      sections.push({
        title: `Dishes Matching Price Filter`,
        columns: ["Dish", "Category", "Diet", "Price", "Status"],
        rows: filtered.map((d) => [d.name, catById.get(d.category_id) || "—", d.is_vegetarian ? "Veg" : "Non-Veg", inr(d.price), d.is_available ? "Active" : "Off"]),
      });
    }

    followUps.push("Which dishes had zero orders in the last 30 days?");
  }

  // --- 3. LIVE FLOOR, KITCHEN & SERVICE REQUESTS ---
  if (intents.liveFloor || tableMatch) {
    const [openSessions, activeOrders, pendingRequests] = await Promise.all([
      db.find<TableSession>("sessions", { filter: { status: { $in: ["active", "bill_generated"] } } }),
      db.find<OrderDoc>("orders", { filter: { status: { $in: ["pending_approval", "accepted", "sent_to_kitchen", "preparing", "ready"] } }, sort: { created_at: -1 } }),
      db.find<ServiceRequest>("service_requests", { filter: { status: { $in: ["pending", "acknowledged"] } }, sort: { created_at: -1 } }),
    ]);
    sources.add("sessions");
    sources.add("orders");
    sources.add("service_requests");

    const sessionByTable = new Map(openSessions.map((s) => [s.table_id, s]));
    const occupiedTables = allTables.filter((t) => t.status !== "available" || sessionByTable.has(t.id));
    const freeTables = allTables.filter(t => t.status === "available" && !sessionByTable.has(t.id));

    metrics.push({
      label: "Live Floor Tables",
      value: `${occupiedTables.length} / ${allTables.length}`,
      hint: `${activeOrders.length} open kitchen tickets • ${pendingRequests.length} waiter calls`,
      tone: occupiedTables.length > 0 ? "amber" : "neutral",
    });

    if (occupiedTables.length > 0) {
      sections.push({
        title: "Live Occupied Tables & Running Bills",
        columns: ["Table", "Session", "Customer", "Status", "Running Total"],
        rows: occupiedTables.map((t) => {
          const s = sessionByTable.get(t.id);
          return [
            t.table_number,
            s ? `TS-${s.session_number}` : "—",
            s?.customer_name || s?.customer_phone || "Walk-in",
            s?.status === "bill_generated" ? "Bill Generated" : "Active Dining",
            inr(money(s?.running_total)),
          ];
        }),
      });
    } else if (intents.liveFloor && !intents.isBroad) {
      sections.push({
        title: "Live Floor Status",
        bullets: [`All ${allTables.length} tables are currently available.`],
      });
    }

    if (/\b(free|available)\b/.test(qLower) && /\btables?\b/.test(qLower)) {
      summaryParts.push(freeTables.length
        ? `${freeTables.length} tables available: ${freeTables.map(t => t.table_number).join(", ")}.`
        : "There are no tables available right now.");
    } else if (intents.liveFloor && !intents.isBroad) {
      summaryParts.push(
        `Live floor: **${occupiedTables.length}/${allTables.length}** tables occupied, **${activeOrders.length}** active kitchen tickets, **${pendingRequests.length}** service requests.`,
      );
    }

    if (activeOrders.length > 0) {
      sections.push({
        title: "Open Kitchen Queue",
        columns: ["Order #", "Table", "Status", "Items", "Subtotal"],
        rows: activeOrders.slice(0, 12).map((o) => [
          `#${o.order_number}`,
          o.table_number || "—",
          o.status.replace(/_/g, " "),
          String((o.items ?? []).reduce((s, i) => s + money(i.quantity), 0)),
          inr(money(o.subtotal)),
        ]),
      });
    }

    if (pendingRequests.length > 0) {
      sections.push({
        title: "Pending Service Requests",
        columns: ["Table", "Request", "Status", "Time"],
        rows: pendingRequests.map((r) => [r.table_number, r.type.toUpperCase(), r.status, formatIstDateTime(r.created_at)]),
      });
    }

    followUps.push("Show all unpaid bills and open dining sessions");
  }

  // --- 4. CUSTOMERS & COUPONS ---
  if (intents.customersCoupons || phoneDigitsMatch) {
    const [customers, coupons, visits, topSingleVisits] = await Promise.all([
      db.find<CustomerProfile>("customers", { sort: { total_spent: -1 }, limit: 1000 }),
      db.find<Coupon>("coupons", { sort: { created_at: -1 }, limit: 200 }),
      db.find<CustomerVisit>("customer_visits", { filter: timestampFilter("visited_at", range), sort: { visited_at: -1 }, limit: 500 }),
      db.find<CustomerVisit>("customer_visits", { sort: { amount: -1 }, limit: 5 }),
    ]);
    sources.add("customers");
    sources.add("coupons");
    sources.add("customer_visits");

    const customerByIdOrPhone = new Map<string, CustomerProfile>();
    for (const c of customers) {
      customerByIdOrPhone.set(c.id, c);
      if (c.phone) customerByIdOrPhone.set(c.phone, c);
    }

    const matchedCustomers = phoneDigitsMatch
      ? customers.filter((c) => c.phone.includes(phoneDigitsMatch))
      : customers.filter((c) => c.name && c.name.trim().length >= 3 && qLower.includes(c.name.trim().toLowerCase()));

    if (matchedCustomers.length > 0) {
      sections.push({
        title: "Matched Customer Profile(s)",
        columns: ["Name", "Phone", "Visits", "Total Spent", "Last Visit"],
        rows: matchedCustomers.slice(0, 10).map((c) => [
          c.name || "Unnamed",
          c.phone,
          String(c.total_visits),
          inr(c.total_spent),
          c.last_visit_at ? formatIstDateTime(c.last_visit_at) : "—",
        ]),
      });
      const mc = matchedCustomers[0];
      summaryParts.push(`Customer **${mc.name || "Guest"}** (${mc.phone}) has **${mc.total_visits}** visit(s) totaling **${inr(mc.total_spent)}**.`);
    } else if (intents.customersCoupons) {
      const topCustomers = customers.filter((c) => c.total_visits > 0 || c.total_spent > 0).slice(0, 8);
      if (topCustomers.length > 0) {
        sections.push({
          title: `Top VIP Customers (${customers.length} Total Profiles)`,
          columns: ["Customer", "Phone", "Visits", "Total Spent", "Last Visit"],
          rows: topCustomers.map((c) => [
            c.name || "Guest",
            c.phone,
            String(c.total_visits),
            inr(c.total_spent),
            c.last_visit_at ? formatIstDateTime(c.last_visit_at) : "—",
          ]),
        });
        const top1 = topCustomers[0];
        const top2 = topCustomers[1];
        summaryParts.push(
          `Highest spending customer overall is **${top1.name || "Guest"}** (${top1.phone}) with **${inr(top1.total_spent)}** across **${top1.total_visits}** visit(s)${top2 ? `, followed by **${top2.name || "Guest"}** (${inr(top2.total_spent)})` : ""}.`,
        );
      }

      const maxVisit = topSingleVisits[0];
      if (maxVisit && money(maxVisit.amount) > 0) {
        const owner = customerByIdOrPhone.get(maxVisit.customer_id) || customerByIdOrPhone.get(maxVisit.phone);
        const ownerLabel = owner?.name ? `${owner.name} (${maxVisit.phone})` : maxVisit.phone;
        sections.push({
          title: "Highest Single Customer Visit Bills",
          columns: ["Customer", "Bill Amount", "Visit #", "Paid At"],
          rows: topSingleVisits
            .filter((v) => money(v.amount) > 0)
            .map((v) => {
              const vo = customerByIdOrPhone.get(v.customer_id) || customerByIdOrPhone.get(v.phone);
              return [
                vo?.name ? `${vo.name} (${v.phone})` : v.phone,
                inr(v.amount),
                String(v.visit_number),
                formatIstDateTime(v.visited_at),
              ];
            }),
        });
        summaryParts.push(`Highest single customer bill recorded is **${inr(maxVisit.amount)}** by **${ownerLabel}**.`);
      } else if (visits.length > 0 && topCustomers.length === 0) {
        summaryParts.push(`Recorded **${visits.length}** customer visits in **${periodLabel}** across **${customers.length}** saved customer profiles.`);
      }
    }

    const activeCoupons = coupons.filter((c) => c.status === "active");
    if (/coupon|promo|code|discount/i.test(qLower) || (intents.customersCoupons && activeCoupons.length > 0)) {
      sections.push({
        title: `Coupons (${activeCoupons.length} Active / ${coupons.length} Total)`,
        columns: ["Code", "Title", "Discount", "Used", "Status"],
        rows: coupons.slice(0, 10).map((c) => [
          c.code,
          c.title,
          c.discount_type === "percentage" ? `${c.discount_value}%` : inr(c.discount_value),
          `${c.used_count}${c.max_uses ? ` / ${c.max_uses}` : ""}`,
          c.status,
        ]),
      });
    }
  }

  // --- 5. INVOICES, UNPAID BILLS & CANCELLED ORDERS ---
  if (intents.invoicesBilling || invoiceMatch || tableMatch) {
    const explicitPeriodInQ = /\b(today|aaj|yesterday|kal|week|month|30\s*days|\d{4}-\d{2}-\d{2})\b/i.test(qLower);
    const highestBillAsk = highestHint && /\b(bill|bills|invoice|invoices)\b/i.test(qLower);
    const invoiceFilter = invoiceMatch
      ? { invoice_number: { $regex: invoiceMatch, $options: "i" } }
      : highestBillAsk && !explicitPeriodInQ
      ? {}
      : timestampFilter("generated_at", range);

    const [invoices, rejectedOrders] = await Promise.all([
      db.find<Invoice>("invoices", {
        filter: invoiceFilter,
        projection: { id: 1, session_id: 1, invoice_number: 1, table_number: 1, grand_total: 1, discount: 1, generated_at: 1 },
        sort: highestBillAsk ? { grand_total: -1 } : { generated_at: -1 },
        limit: highestBillAsk ? 50 : 250,
      }),
      db.find<OrderDoc>("orders", {
        filter: { status: "rejected", ...timestampFilter("created_at", range) },
        projection: { order_number: 1, table_number: 1, subtotal: 1, created_at: 1 },
        sort: { created_at: -1 },
        limit: 100,
      }),
    ]);
    const invoiceIds = invoices.map((i) => i.id);
    const sessionIds = [...new Set(invoices.slice(0, 15).map((i) => i.session_id).filter(Boolean))];
    const [payments, invSessions] = await Promise.all([
      invoiceIds.length
        ? db.find<Payment>("payments", {
            filter: { invoice_id: { $in: invoiceIds } },
            projection: { invoice_id: 1, method: 1 },
          })
        : Promise.resolve([]),
      sessionIds.length
        ? db.find<TableSession>("sessions", {
            filter: { id: { $in: sessionIds } },
            projection: { id: 1, customer_name: 1, customer_phone: 1 },
          })
        : Promise.resolve([]),
    ]);
    sources.add("invoices");
    sources.add("payments");
    sources.add("orders");
    if (invSessions.length > 0) sources.add("sessions");

    const paymentByInvoice = new Map(payments.map((p) => [p.invoice_id, p]));
    const sessionOwnerMap = new Map(
      invSessions.map((s) => [s.id, s.customer_name || s.customer_phone || "Walk-in"]),
    );
    const filteredInvoices = tableMatch
      ? invoices.filter((inv) => inv.table_number.toLowerCase().includes(tableMatch.toLowerCase()))
      : invoices;

    const unpaidInvoices = filteredInvoices.filter((inv) => !paymentByInvoice.has(inv.id));

    if (highestBillAsk && filteredInvoices.length > 0) {
      const topInv = filteredInvoices[0];
      const topOwner = sessionOwnerMap.get(topInv.session_id);
      sections.push({
        title: `Highest Value Invoices (${explicitPeriodInQ ? periodLabel : "All Time"})`,
        columns: ["Invoice #", "Customer", "Table", "Grand Total", "Payment", "Date"],
        rows: filteredInvoices.slice(0, 8).map((inv) => {
          const p = paymentByInvoice.get(inv.id);
          return [
            inv.invoice_number,
            sessionOwnerMap.get(inv.session_id) || "Walk-in",
            inv.table_number,
            inr(inv.grand_total),
            p ? `Paid (${p.method.toUpperCase()})` : "UNPAID",
            formatIstDateTime(inv.generated_at),
          ];
        }),
      });
      summaryParts.push(
        `Highest single invoice is **${topInv.invoice_number}**${topOwner ? ` (${topOwner})` : ""} on Table **${topInv.table_number}** for **${inr(topInv.grand_total)}**.`,
      );
    } else if (invoiceMatch || tableMatch || unpaidInvoices.length > 0 || /invoice|bill/i.test(qLower)) {
      const listToShow = /unpaid|due|outstanding/i.test(qLower) ? unpaidInvoices : filteredInvoices.slice(0, 10);
      if (listToShow.length > 0) {
        sections.push({
          title: /unpaid|due|outstanding/i.test(qLower)
            ? `Unpaid Generated Bills (${unpaidInvoices.length})`
            : `Recent Bills & Payment Status (${filteredInvoices.length})`,
          columns: ["Invoice #", "Table", "Total", "Discount", "Payment", "Generated"],
          rows: listToShow.slice(0, 12).map((inv) => {
            const p = paymentByInvoice.get(inv.id);
            return [
              inv.invoice_number,
              inv.table_number,
              inr(inv.grand_total),
              inr(inv.discount),
              p ? `Paid (${p.method.toUpperCase()})` : "UNPAID",
              formatIstDateTime(inv.generated_at),
            ];
          }),
        });
      }
    }

    if (rejectedOrders.length > 0 && (/cancel|reject|loss|bill|invoice/i.test(qLower) || intents.isBroad)) {
      const lostVal = rejectedOrders.reduce((s, o) => s + money(o.subtotal), 0);
      sections.push({
        title: `Cancelled / Rejected Orders (${rejectedOrders.length} · ${inr(lostVal)})`,
        columns: ["Order #", "Table", "Value", "Time"],
        rows: rejectedOrders.slice(0, 8).map((o) => [`#${o.order_number}`, o.table_number || "—", inr(o.subtotal), formatIstDateTime(o.created_at)]),
      });
    }
  }

  // --- 6. EVENT PRE-BOOKINGS ---
  if (intents.prebookings) {
    const prebookings = await db.find<Prebooking>("prebookings", { sort: { event_at: 1 }, limit: 300 });
    sources.add("prebookings");

    const nowMs = Date.now();
    const upcoming = prebookings.filter(
      (p) => ["pending", "confirmed"].includes(p.status) && new Date(p.event_at).getTime() >= nowMs - 24 * 60 * 60 * 1000,
    );
    const pendingCount = prebookings.filter((p) => p.status === "pending").length;

    if (upcoming.length > 0 || !intents.isBroad) {
      sections.push({
        title: `Event Pre-bookings (${upcoming.length} Upcoming · ${pendingCount} Pending Approval)`,
        columns: ["Customer", "Event", "Guests", "Event Date", "Status", "Advance Paid"],
        rows: (upcoming.length ? upcoming : prebookings.slice(0, 8)).slice(0, 10).map((pb) => {
          const paid = (pb.payments ?? []).reduce((s, p) => s + (p.kind === "refund" ? -money(p.amount) : money(p.amount)), 0);
          return [
            `${pb.customer_name} (${pb.customer_phone})`,
            pb.event_type,
            String(pb.guest_count),
            formatIstDateTime(pb.event_at),
            pb.status,
            inr(paid),
          ];
        }),
      });
    }
  }

  // --- 7. REVIEWS & RATINGS ---
  if (intents.reviews) {
    const allReviews = await db.find<CustomerReview>("reviews", { sort: { created_at: -1 }, limit: 500 });
    sources.add("reviews");

    if (allReviews.length > 0) {
      const avg = allReviews.reduce((s, r) => s + money(r.rating), 0) / allReviews.length;
      const lowReviews = allReviews.filter((r) => r.rating <= 3);

      metrics.push({
        label: "Average Rating",
        value: `${avg.toFixed(2)} ★`,
        hint: `${allReviews.length} reviews (${lowReviews.length} ≤3★)`,
        tone: avg >= 4 ? "emerald" : avg >= 3 ? "amber" : "rose",
      });

      const toDisplay = /low|bad|complaint|worst|1|2/i.test(qLower) && lowReviews.length > 0
        ? lowReviews
        : allReviews;

      sections.push({
        title: /low|bad|complaint|worst/i.test(qLower) ? `Low-Rated Reviews (${lowReviews.length})` : `Recent Customer Reviews`,
        columns: ["Rating", "Table", "Customer", "Comment", "Date"],
        rows: toDisplay.slice(0, 8).map((r) => [
          `${r.rating} ★`,
          r.table_number || "—",
          r.customer_name || "Guest",
          (r.comment || (r.tags?.length ? r.tags.join(", ") : "No comment")).slice(0, 90),
          formatIstDateTime(r.created_at),
        ]),
      });
    } else if (!intents.isBroad) {
      sections.push({
        title: "Customer Reviews",
        bullets: ["No customer reviews have been submitted yet."],
      });
    }
  }

  const uniqueFollowUps = [...new Set([
    ...followUps,
    "What are the top 5 veg dishes and top 5 non-veg dishes this month?",
    "Show all expenses and net profit for the last 7 days",
    "Which customers visited most and what coupons are active?",
  ])].slice(0, 4);

  const sectionFacts = sections.flatMap(section => [
    ...(section.bullets ?? []).map(text => `${section.title}. ${text}`),
    ...(section.rows ?? []).map(row => `${section.title}. ${row.map((value, i) =>
      `${section.columns?.[i] ?? "Value"}: ${value}`).join(", ")}.`),
  ]);
  const facts = [...summaryParts, ...metrics.map(m => `${m.label}: ${m.value}. ${m.hint ?? ""}`.trim()), ...sectionFacts];
  const selected = planned && facts.length ? await selectRestaurantFacts(question, periodLabel, facts) : null;
  const answer = (selected === null ? summaryParts.join(" ") || sectionFacts[0] : selected.join(" ")) || (hindi
    ? `${restaurant} के रिकॉर्ड में इस सवाल के लिए जानकारी नहीं मिली।`
    : `I found no matching information in ${restaurant}'s records.`);

  return {
    answer,
    periodLabel,
    metrics,
    sections,
    followUpQuestions: uniqueFollowUps,
    sourcesQueried: [...sources],
    modelUsed: planned?.model,
    readOnlyVerified: true,
    generatedAt: new Date().toISOString(),
  };
}
