import { getMongoDb } from "@/lib/mongodb";
import { getSettings, isRestaurantOpen } from "@/lib/mongo-store";
import type {
  Coupon,
  CustomerReview,
  MenuCategory,
  MenuItem,
  RestaurantSettings,
  RestaurantTable,
} from "@/lib/types";
import type { WhatsAppListSection, WhatsAppReplyButton } from "@/lib/whatsapp";

export const BOOKING_SUPPORT_MOBILE = "+91 88093 61802";
export const BOOKING_SUPPORT_LANDLINE = "0612-4615932";
export const DEFAULT_ADDRESS = "First Floor, Harnichak More, Beur Jail Road, Anisabad, Patna, Bihar 800002";
export const DEFAULT_EMAIL = "contact@zcaferestro.in";

export interface LiveFaqContext {
  brand: string;
  baseUrl: string;
  menuPdfUrl: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  isOpen: boolean;
  closedReason?: string;
  isOrderingEnabled: boolean;
  roomServiceEnabled: boolean;
  taxPct: number;
  serviceChargePct: number;
  rushMode: string;
  availableTables: number;
  totalTables: number;
  totalSeats: number;
  vegCount: number;
  nonVegCount: number;
  totalMenuItems: number;
  categoryNames: string[];
  chefSpecials: { name: string; price: number }[];
  minPrice: number | null;
  maxPrice: number | null;
  activeCoupons: { code: string; title: string; label: string; minOrder: number }[];
  avgRating: number | null;
  reviewCount: number;
}

export interface WhatsAppFaqResponse {
  sendMenuPdf: boolean;
  menuPdfUrl: string;
  menuPdfCaption: string;
  card?: {
    header?: string;
    body: string;
    footer?: string;
    buttons: WhatsAppReplyButton[];
  };
  listMenu?: {
    header: string;
    body: string;
    footer: string;
    buttonLabel: string;
    sections: WhatsAppListSection[];
  };
  fallbackText: string;
}

export const DEFAULT_PUBLIC_BASE_URL = "https://www.zcaferestro.in";

export function resolvePublicBaseUrl(requestUrl?: string): string {
  const candidates = [process.env.NEXT_PUBLIC_APP_URL?.trim()];
  if (requestUrl) {
    try {
      candidates.push(new URL(requestUrl).origin);
    } catch {
      // Ignore malformed request URL
    }
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    candidates.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) continue;
      // Avoid bare zcaferestro.in 308 redirect for Meta media downloads
      if (host === "zcaferestro.in") return DEFAULT_PUBLIC_BASE_URL;
      return `https://${u.host}`;
    } catch {
      // Skip invalid URL candidates
    }
  }
  return DEFAULT_PUBLIC_BASE_URL;
}

function buildCleanAddress(settings: Partial<RestaurantSettings>): string {
  const base = settings.address?.trim();
  if (!base) return DEFAULT_ADDRESS;
  const lower = base.toLowerCase();
  const extras = [settings.city, settings.state, settings.pincode]
    .map((v) => v?.trim())
    .filter((v): v is string => Boolean(v))
    .filter((v) => !lower.includes(v.toLowerCase()));
  return extras.length ? `${base}, ${extras.join(", ")}` : base;
}

export async function loadLiveFaqContext(requestUrl?: string): Promise<LiveFaqContext> {
  const db = await getMongoDb();
  const nowIso = new Date().toISOString();

  const [liveSettings, tables, items, categories, coupons, reviews] = await Promise.all([
    db.collection<RestaurantSettings>("settings").findOne({}, { projection: { _id: 0 } }),
    db.collection<RestaurantTable>("tables").find({}, { projection: { _id: 0, status: 1, seating_capacity: 1 } }).toArray(),
    db.collection<MenuItem>("items").find(
      { is_available: { $ne: false } },
      { projection: { _id: 0, name: 1, price: 1, is_vegetarian: 1, is_chef_special: 1 } },
    ).toArray(),
    db.collection<MenuCategory>("categories").find(
      { is_active: { $ne: false } },
      { projection: { _id: 0, name: 1 } },
    ).sort({ display_order: 1 }).toArray(),
    db.collection<Coupon>("coupons").find(
      {
        status: "active",
        customer_phone: { $exists: false },
        customer_id: { $exists: false },
        $or: [{ expires_at: { $exists: false } }, { expires_at: { $gt: nowIso } }],
      },
      { projection: { _id: 0, code: 1, title: 1, discount_type: 1, discount_value: 1, minimum_order_value: 1, max_uses: 1, used_count: 1 } },
    ).limit(6).toArray(),
    db.collection<CustomerReview>("reviews").find({}, { projection: { _id: 0, rating: 1 } }).toArray(),
  ]);

  const settings = liveSettings ?? (await getSettings());
  const openStatus = isRestaurantOpen(settings);
  const baseUrl = resolvePublicBaseUrl(requestUrl);
  const brand = settings.name || settings.hotel_name || "Z Cafe & Restro";
  const address = buildCleanAddress(settings);

  const prices = items.map((i) => Number(i.price)).filter((p) => Number.isFinite(p) && p > 0);
  const vegCount = items.filter((i) => i.is_vegetarian).length;
  const nonVegCount = items.filter((i) => !i.is_vegetarian).length;
  const chefSpecials = items
    .filter((i) => i.is_chef_special)
    .slice(0, 5)
    .map((i) => ({ name: i.name, price: i.price }));

  const validCoupons = coupons
    .filter((c) => !c.max_uses || c.used_count < c.max_uses)
    .slice(0, 4)
    .map((c) => ({
      code: c.code,
      title: c.title,
      label: c.discount_type === "percentage" ? `${c.discount_value}% OFF` : `₹${c.discount_value} OFF`,
      minOrder: c.minimum_order_value || 0,
    }));

  const ratingSum = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
  const avgRating = reviews.length > 0 ? Number((ratingSum / reviews.length).toFixed(1)) : null;

  return {
    brand,
    baseUrl,
    menuPdfUrl: `${baseUrl}/restaurant-menu/z-cafe-menu.pdf`,
    address,
    phone: settings.phone || BOOKING_SUPPORT_MOBILE,
    email: settings.email || DEFAULT_EMAIL,
    hours: openStatus.hours || settings.opening_hours || "11:00 AM - 11:00 PM",
    isOpen: openStatus.isOpen,
    closedReason: openStatus.reason,
    isOrderingEnabled: settings.is_ordering_enabled !== false,
    roomServiceEnabled: Boolean(settings.room_service_enabled),
    taxPct: Number(settings.tax_percentage) || 0,
    serviceChargePct: Number(settings.service_charge_percentage) || 0,
    rushMode: settings.kitchen_rush_mode || "normal",
    availableTables: tables.filter((t) => t.status === "available").length,
    totalTables: tables.length,
    totalSeats: tables.reduce((sum, t) => sum + (Number(t.seating_capacity) || 4), 0),
    vegCount,
    nonVegCount,
    totalMenuItems: items.length,
    categoryNames: categories.map((c) => c.name).slice(0, 8),
    chefSpecials,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    activeCoupons: validCoupons,
    avgRating,
    reviewCount: reviews.length,
  };
}

interface FaqRule {
  id: string;
  title: string;
  pattern: RegExp;
  build: (ctx: LiveFaqContext) => string;
}

const FAQ_RULES: FaqRule[] = [
  // 1. Live Opening Timing & Open Today Status
  {
    id: "timing",
    title: "🕒 Opening Status & Hours",
    pattern: /\b(open|opening|close|closing|closed|time|timing|timings|hours|hour|schedule|status|today|aaj|abhi|now|kab|kitne|baje|khula|khul|band)\b/i,
    build: (ctx) => {
      const badge = ctx.isOpen
        ? `🟢 *OPEN NOW* — Welcome in!`
        : `🔴 *CURRENTLY CLOSED*${ctx.closedReason ? `\n_${ctx.closedReason}_` : ""}`;
      return (
        `${badge}\n\n` +
        `🕒 *Daily Hours:* ${ctx.hours}\n` +
        `📍 *Location:* Anisabad, Patna`
      );
    },
  },
  // 2. Address & Location
  {
    id: "address",
    title: "📍 Address & Location",
    pattern: /\b(address|addres|adress|locat|location|where|direction|directions|map|maps|reach|landmark|kaha|kahan|kidhar|pata|jagah|anisabad|beur|patna|harnichak)\b/i,
    build: (ctx) =>
      `${ctx.address}\n\n` +
      `🕒 *Hours:* ${ctx.hours}\n` +
      `📞 *Help / Directions:* ${BOOKING_SUPPORT_MOBILE} | ${BOOKING_SUPPORT_LANDLINE}`,
  },
  // 3. Table Booking Contact & Procedure
  {
    id: "booking",
    title: "📞 Table Booking",
    pattern: /\b(book|booking|table|tables|reserve|reservation|seat|seats|prebook|pre-book)\b/i,
    build: (ctx) => {
      const floor =
        ctx.totalTables > 0
          ? `🪑 *Live Floor:* ${ctx.availableTables} of ${ctx.totalTables} tables available now\n\n`
          : "";
      return (
        `${floor}` +
        `*Call in this number for bookings:*\n` +
        `📱 Mobile: ${BOOKING_SUPPORT_MOBILE}\n` +
        `☎️ Landline: ${BOOKING_SUPPORT_LANDLINE}\n\n` +
        `📝 Please share your *Name, Date, Time & Total Guests* to confirm your table.`
      );
    },
  },
  // 4. Party / Birthday / Anniversary / Corporate Event & Catering
  {
    id: "events",
    title: "🎉 Party & Event Bookings",
    pattern: /\b(party|birthday|anniversary|event|celebration|celebrate|hall|banquet|gathering|corporate|decoration|catering|bulk|packages|package)\b/i,
    build: (ctx) =>
      `🎂 We host birthdays, anniversaries & group celebrations (packages on pages 6–7 of our Menu PDF).\n\n` +
      `*Call in this number for bookings:*\n` +
      `📱 Mobile: ${BOOKING_SUPPORT_MOBILE}\n` +
      `☎️ Landline: ${BOOKING_SUPPORT_LANDLINE}\n\n` +
      `🌐 Or submit an event inquiry at ${ctx.baseUrl}`,
  },
  // 5. Menu Web Link & Categories Overview
  {
    id: "menu",
    title: "📄 Menu & Dishes",
    pattern: /\b(menu|pdf|dishes|dish|food|khana|khabar|card|item|items|eat|list|catalogue|catalog)\b/i,
    build: (ctx) => {
      const cats = ctx.categoryNames.length ? `\n🍴 *Categories:* ${ctx.categoryNames.join(" • ")}` : "";
      const itemsLine = ctx.totalMenuItems > 0 ? ` (${ctx.totalMenuItems} active dishes)` : "";
      return `*${ctx.brand} Menu*${itemsLine}${cats}\n\n🌐 *Search online:* ${ctx.baseUrl}/menu`;
    },
  },
  // 6. Veg vs Non-Veg / Cuisine Info
  {
    id: "dietary_veg",
    title: "🥗 Veg & Non-Veg Options",
    pattern: /\b(veg|nonveg|non-veg|vegetarian|pure veg|chicken|mutton|paneer|cuisine|indian|chinese|mughlai)\b/i,
    build: (ctx) =>
      `🟢 *Vegetarian:* ${ctx.vegCount || "Full range of"} dishes\n` +
      `🔴 *Non-Vegetarian:* ${ctx.nonVegCount || "Full range of"} dishes\n\n` +
      `Cuisines include Indian Curries, Tandoor & Kebabs, Biryani, Chinese, Thalis & Café drinks.\n` +
      `🌐 Browse & filter: ${ctx.baseUrl}/menu`,
  },
  // 7. Popular Sections (Soups, Kebabs, Biryani, Chinese, Drinks)
  {
    id: "dishes_specific",
    title: "🍛 Popular Menu Sections",
    pattern: /\b(soup|soups|starter|starters|kebab|kabab|tandoor|tikka|biryani|curry|curries|thali|naan|roti|noodles|manchurian|fried rice|coffee|tea|chai|mocktail|drink|drinks)\b/i,
    build: (ctx) =>
      `• *Soups, Tandoor Starters & Kebabs*\n` +
      `• *Biryani, Indian Curries, Breads & Thalis*\n` +
      `• *Chinese & Café Beverages*\n\n` +
      `🌐 Live prices & full list: ${ctx.baseUrl}/menu`,
  },
  // 8. Chef Specials & Recommended Dishes
  {
    id: "specials",
    title: "⭐ Chef's Specials",
    pattern: /\b(special|specials|best|popular|famous|recommend|recommended|must try|favourite|favorite|top dish)\b/i,
    build: (ctx) => {
      if (ctx.chefSpecials.length > 0) {
        const list = ctx.chefSpecials.map((s) => `• *${s.name}* — ₹${s.price}`).join("\n");
        return `${list}\n\n🌐 Full menu: ${ctx.baseUrl}/menu`;
      }
      return `Explore our freshly prepared Kebabs, Biryani, Chinese platters, Thalis & Café drinks at ${ctx.baseUrl}/menu.`;
    },
  },
  // 9. Price Range & Budget
  {
    id: "pricing",
    title: "💰 Menu Price Range",
    pattern: /\b(price|prices|cost|costly|cheap|cheapest|budget|affordable|starting|rate|rates|how much)\b/i,
    build: (ctx) => {
      const rangeNote =
        ctx.minPrice !== null && ctx.maxPrice !== null
          ? `Dishes range from *₹${ctx.minPrice}* to *₹${ctx.maxPrice}* across all categories.`
          : `Welcome drinks start from *₹20* and soups from *₹89*.`;
      return `${rangeNote}\nAll prices are in INR (₹).\n\n🌐 View dish prices: ${ctx.baseUrl}/menu`;
    },
  },
  // 10. Offers, Coupons & Discounts
  {
    id: "offers",
    title: "🎟️ Offers & Coupons",
    pattern: /\b(offer|offers|discount|discounts|coupon|coupons|promo|voucher|deal|deals|code)\b/i,
    build: (ctx) => {
      if (ctx.activeCoupons.length > 0) {
        const list = ctx.activeCoupons
          .map((c) => `• *${c.code}* — ${c.label}${c.minOrder > 0 ? ` _(min ₹${c.minOrder})_` : ""}`)
          .join("\n");
        return `${list}\n\n_Apply or mention your coupon before bill generation._`;
      }
      return `No public coupon codes are active right now. Ask our floor manager about in-house specials when ordering.`;
    },
  },
  // 11. QR Code Ordering Procedure & Wait Time
  {
    id: "qr_ordering",
    title: "📱 QR Table Ordering",
    pattern: /\b(qr|scan|how to order|order kaise|kaise order|ordering|wait|waiting|prep|ready|rush)\b/i,
    build: (ctx) => {
      const state = ctx.isOrderingEnabled
        ? `🟢 QR ordering is *Active* (Kitchen mode: _${ctx.rushMode}_).`
        : `🟡 QR ordering is currently paused — please order directly with our staff.`;
      return (
        `1️⃣ Scan the QR code on your dining table.\n` +
        `2️⃣ Pick dishes, add notes & submit order.\n` +
        `3️⃣ Manager sends it straight to the kitchen.\n\n` +
        `${state}`
      );
    },
  },
  // 12. Payment Methods
  {
    id: "payment",
    title: "💳 Payment Methods",
    pattern: /\b(pay|payment|payments|upi|cash|card|gpay|phonepe|paytm|online pay)\b/i,
    build: () =>
      `Payment is made at the restaurant after your meal.\n\n` +
      `✅ Accepted: *Cash* and *UPI* (GPay, PhonePe, Paytm, BHIM).`,
  },
  // 13. GST, Taxes & WhatsApp Invoices
  {
    id: "billing_gst",
    title: "🧾 Billing, GST & Invoices",
    pattern: /\b(gst|tax|taxes|service charge|bill|billing|invoice|receipt)\b/i,
    build: (ctx) =>
      `• *GST:* ${ctx.taxPct}%${ctx.serviceChargePct > 0 ? `\n• *Service Charge:* ${ctx.serviceChargePct}%` : ""}\n` +
      `• *Digital Receipt:* Sent straight to your WhatsApp with a downloadable PDF bill after settlement.`,
  },
  // 14. Customization & Special Dietary Requests
  {
    id: "customization",
    title: "🌶️ Customization & Spice Level",
    pattern: /\b(spicy|mild|less oil|jain|garlic|onion|custom|customize|allergy|instruction|instructions|special request)\b/i,
    build: () =>
      `You can add special preparation notes (less spicy, less oil, preferences) directly in the QR order cart or tell your server before ordering.`,
  },
  // 15. Cancellation & Refund Policy
  {
    id: "cancellation",
    title: "🔄 Cancellation & Refunds",
    pattern: /\b(cancel|cancellation|refund|refunds|modify order|change order)\b/i,
    build: () =>
      `Once an order is accepted and sent to the kitchen, it cannot be cancelled or refunded.\n` +
      `For urgent changes before prep begins, speak to our manager or call ${BOOKING_SUPPORT_MOBILE}.`,
  },
  // 16. Dine-In, Takeaway & Delivery
  {
    id: "delivery_takeaway",
    title: "🍽️ Dine-In & Takeaway",
    pattern: /\b(delivery|deliver|home delivery|takeaway|parcel|pack|dine in|dine-in|pickup|pick up|swiggy|zomato)\b/i,
    build: (ctx) =>
      `${ctx.brand} specializes in fresh *Dine-In* dining via table QR ordering.\n` +
      `For parcel/takeaway or local inquiries, call ${BOOKING_SUPPORT_MOBILE} or ${BOOKING_SUPPORT_LANDLINE}.`,
  },
  // 17. Seating Capacity & Family Dining
  {
    id: "seating_family",
    title: "👨‍👩‍👧‍👦 Family & Group Seating",
    pattern: /\b(family|group|friends|seating|capacity|tables count|how many tables|space)\b/i,
    build: (ctx) => {
      const cap =
        ctx.totalTables > 0
          ? `🪑 ${ctx.totalTables} tables (${ctx.totalSeats} seats total) · *${ctx.availableTables} free right now*.`
          : `Comfortable family and group dining space is available.`;
      return `${cap}\n\nCall in this number for bookings: ${BOOKING_SUPPORT_MOBILE} | ${BOOKING_SUPPORT_LANDLINE}`;
    },
  },
  // 18. Contact Numbers, Helpline & Email
  {
    id: "contact",
    title: "☎️ Contact & Support",
    pattern: /\b(contact|phone|number|mobile|landline|call|email|helpline|support|manager|owner)\b/i,
    build: (ctx) =>
      `📱 *Mobile / WhatsApp (Bookings):* ${BOOKING_SUPPORT_MOBILE}\n` +
      `☎️ *Landline:* ${BOOKING_SUPPORT_LANDLINE}\n` +
      `📞 *Restaurant Line:* ${ctx.phone}\n` +
      `✉️ *Email:* ${ctx.email}\n` +
      `📍 *Address:* ${ctx.address}`,
  },
  // 19. Reviews, Feedback & Complaints
  {
    id: "reviews",
    title: "⭐ Guest Reviews & Feedback",
    pattern: /\b(review|reviews|rating|ratings|star|stars|feedback|complaint|complain|issue|problem|suggest)\b/i,
    build: (ctx) => {
      const rating = ctx.avgRating !== null ? `🌟 *Guest Rating:* ${ctx.avgRating} ★ (${ctx.reviewCount} reviews)\n\n` : "";
      return `${rating}We'd love your feedback! Message us here, call ${BOOKING_SUPPORT_MOBILE}, or email ${ctx.email}.`;
    },
  },
  // 20. Privacy Policy & Terms
  {
    id: "legal",
    title: "🔒 Privacy & Terms",
    pattern: /\b(privacy|terms|policy|data|legal|conditions)\b/i,
    build: (ctx) =>
      `• Privacy Policy: ${ctx.baseUrl}/privacy-policy\n• Terms & Conditions: ${ctx.baseUrl}/terms-and-conditions`,
  },
  // 21. Sunday, Holidays & Walk-in Availability
  {
    id: "sunday_holiday",
    title: "📅 Weekends & Walk-ins",
    pattern: /\b(sunday|weekend|holiday|holidays|festival|walk-in|walkin|appointment|prior booking)\b/i,
    build: (ctx) =>
      `Both walk-in guests and advance reservations are welcome during ${ctx.hours}.\n\n` +
      `Call in this number for weekend/group bookings: ${BOOKING_SUPPORT_MOBILE} | ${BOOKING_SUPPORT_LANDLINE}`,
  },
  // 22. Table Service (Waiter, Water, Cutlery, Quick Help)
  {
    id: "table_service",
    title: "🛎️ Table Assistance",
    pattern: /\b(waiter|server|water|cutlery|spoon|fork|napkin|cleaning|clean|help at table)\b/i,
    build: () =>
      `When seated, scan your table QR code to request a *Waiter, Water, Cutlery, Cleaning, or your Bill* in one tap.`,
  },
  // 23. Room Service / Hotel Inquiries
  {
    id: "room_service",
    title: "🏨 Room Service Info",
    pattern: /\b(room service|hotel|stay|room|rooms)\b/i,
    build: (ctx) =>
      ctx.roomServiceEnabled
        ? `Room service is *enabled* at ${ctx.brand}. Scan your room QR or call ${BOOKING_SUPPORT_MOBILE} | ${BOOKING_SUPPORT_LANDLINE}.`
        : `We focus on dine-in dining and event bookings. Call ${BOOKING_SUPPORT_MOBILE} or ${BOOKING_SUPPORT_LANDLINE} for special requests.`,
  },
  // 24. Lunch, Dinner, Thalis & Combos
  {
    id: "thali_dinner_lunch",
    title: "🍲 Lunch, Dinner & Thalis",
    pattern: /\b(lunch|dinner|breakfast|brunch|meal|meals|combo|combos|platter|platters)\b/i,
    build: (ctx) =>
      `Join us during *${ctx.hours}* for Soups, Kebabs, Curries, Biryani, Chinese, Thalis & Café drinks.\n\n🌐 Menu: ${ctx.baseUrl}/menu`,
  },
];

const RULE_BY_ID = new Map(FAQ_RULES.map((r) => [r.id, r]));

function followUpButtonsFor(matchedIds: string[]): WhatsAppReplyButton[] {
  const primary = matchedIds[0];
  if (primary === "booking" || primary === "events") {
    return [
      { id: "faq:menu", title: "📄 Menu PDF" },
      { id: "faq:timing", title: "🕒 Open Status" },
      { id: "faq:address", title: "📍 Address" },
    ];
  }
  if (primary === "timing") {
    return [
      { id: "faq:menu", title: "📄 Menu PDF" },
      { id: "faq:booking", title: "📞 Book Table" },
      { id: "faq:address", title: "📍 Address" },
    ];
  }
  if (primary === "address") {
    return [
      { id: "faq:timing", title: "🕒 Open Hours" },
      { id: "faq:booking", title: "📞 Book Table" },
      { id: "faq:menu", title: "📄 Menu PDF" },
    ];
  }
  return [
    { id: "faq:menu", title: "📄 Menu PDF" },
    { id: "faq:booking", title: "📞 Book Table" },
    { id: "faq:all", title: "📋 All FAQs" },
  ];
}

function buildInteractiveDirectory(ctx: LiveFaqContext): WhatsAppFaqResponse {
  const statusPill = ctx.isOpen ? "🟢 Open Now" : "🔴 Closed";
  const body =
    `Welcome to *${ctx.brand}*!\n` +
    `${statusPill} · ${ctx.hours}\n` +
    `🪑 ${ctx.availableTables}/${ctx.totalTables} tables free · ⭐ ${ctx.avgRating ? `${ctx.avgRating}★` : "Fresh Dining"}\n\n` +
    `Tap *Explore Options* below to browse topics, or simply type your question.`;

  const fallbackText =
    `*${ctx.brand}* (${statusPill})\n` +
    `• Hours: ${ctx.hours}\n` +
    `• Menu: ${ctx.baseUrl}/menu\n` +
    `• Address: ${ctx.address}\n` +
    `• Call in this number for bookings: ${BOOKING_SUPPORT_MOBILE} | ${BOOKING_SUPPORT_LANDLINE}`;

  return {
    sendMenuPdf: false,
    menuPdfUrl: ctx.menuPdfUrl,
    menuPdfCaption: "",
    listMenu: {
      header: ctx.brand,
      body,
      footer: "Beur Jail Road, Anisabad, Patna",
      buttonLabel: "Explore Options",
      sections: [
        {
          title: "Menu & Offers",
          rows: [
            { id: "faq:menu", title: "Full Menu PDF", description: "Get our 8-page Menu PDF & web link" },
            { id: "faq:specials", title: "Chef Specials", description: "Recommended dishes & live prices" },
            { id: "faq:dietary_veg", title: "Veg & Non-Veg", description: "Browse vegetarian & non-veg options" },
            { id: "faq:offers", title: "Offers & Coupons", description: "Check active promo codes" },
          ],
        },
        {
          title: "Visit & Bookings",
          rows: [
            { id: "faq:timing", title: "Opening Status & Hours", description: "Check if open right now & daily timings" },
            { id: "faq:address", title: "Address & Location", description: "Restaurant directions in Anisabad, Patna" },
            { id: "faq:booking", title: "Book a Table", description: `Call ${BOOKING_SUPPORT_MOBILE} / ${BOOKING_SUPPORT_LANDLINE}` },
            { id: "faq:events", title: "Party & Event Booking", description: "Birthdays, anniversaries & group events" },
          ],
        },
        {
          title: "Dining & Support",
          rows: [
            { id: "faq:payment", title: "Payment & GST Billing", description: "Cash, UPI & WhatsApp PDF bills" },
            { id: "faq:contact", title: "Contact & Support", description: "Phone, landline, email & feedback" },
          ],
        },
      ],
    },
    fallbackText,
  };
}

export function buildFaqWhatsAppReply(
  incomingText: string,
  ctx: LiveFaqContext,
  interactiveId?: string,
): WhatsAppFaqResponse {
  // Handle explicit WhatsApp interactive button/list tap IDs first
  if (interactiveId === "faq:all" || /^\s*(hi|hello|hey|namaste|hlo|help|faq|faqs|start)\s*[!.]?\s*$/i.test(incomingText)) {
    return buildInteractiveDirectory(ctx);
  }

  let matched: FaqRule[] = [];
  if (interactiveId?.startsWith("faq:")) {
    const rule = RULE_BY_ID.get(interactiveId.slice(4));
    if (rule) matched = [rule];
  }

  if (matched.length === 0) {
    matched = FAQ_RULES.filter((rule) => rule.pattern.test(incomingText));
  }

  // Fallback to interactive directory when query doesn't match a specific keyword
  if (matched.length === 0) {
    return buildInteractiveDirectory(ctx);
  }

  const asksForMenuOrPdf = matched.some((m) => m.id === "menu" || m.id === "dishes_specific");
  const topMatched = matched.slice(0, 3);
  const matchedIds = topMatched.map((m) => m.id);
  const body = topMatched.map((m) => m.build(ctx)).join("\n\n");
  const single = topMatched.length === 1 ? topMatched[0] : null;
  const header = single ? single.title : `${ctx.brand} Info`;
  const footer = `Open: ${ctx.hours} · ${BOOKING_SUPPORT_MOBILE}`;

  // When user asks specifically for Menu, send the Menu PDF + follow-up interactive quick buttons
  if (asksForMenuOrPdf && topMatched.length === 1) {
    const menuCardBody =
      `Sent your *${ctx.brand} Full Menu PDF* above!\n` +
      `🌐 Search dishes live: ${ctx.baseUrl}/menu\n\n` +
      `Tap a button below for timings, location, or table booking.`;

    return {
      sendMenuPdf: true,
      menuPdfUrl: ctx.menuPdfUrl,
      menuPdfCaption: `📄 *${ctx.brand} — Full Menu (8 Pages)*\nSearch dishes online: ${ctx.baseUrl}/menu`,
      card: {
        header: "📄 Menu Sent!",
        body: menuCardBody,
        footer,
        buttons: [
          { id: "faq:booking", title: "📞 Book Table" },
          { id: "faq:timing", title: "🕒 Open Status" },
          { id: "faq:all", title: "📋 All FAQs" },
        ],
      },
      fallbackText: menuCardBody,
    };
  }

  return {
    sendMenuPdf: asksForMenuOrPdf,
    menuPdfUrl: ctx.menuPdfUrl,
    menuPdfCaption: `📄 *${ctx.brand} — Full Menu (8 Pages)*\nSearch dishes online: ${ctx.baseUrl}/menu`,
    card: {
      header,
      body,
      footer,
      buttons: followUpButtonsFor(matchedIds),
    },
    fallbackText: `${header}\n\n${body}`,
  };
}
