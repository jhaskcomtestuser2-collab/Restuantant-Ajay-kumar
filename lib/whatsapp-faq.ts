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
  textReply: string | null;
}

export async function loadLiveFaqContext(): Promise<LiveFaqContext> {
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
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://www.zcaferestro.in").replace(/\/$/, "");
  const brand = settings.name || settings.hotel_name || "Z Cafe & Restro";
  const address =
    [settings.address, settings.city, settings.state, settings.pincode].filter(Boolean).join(", ") ||
    DEFAULT_ADDRESS;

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
  pattern: RegExp;
  build: (ctx: LiveFaqContext) => string;
}

const FAQ_RULES: FaqRule[] = [
  // 1. Live Opening Timing & Open Today Status
  {
    id: "timing",
    pattern: /\b(open|opening|close|closing|closed|time|timing|timings|hours|hour|schedule|status|today|aaj|abhi|now|kab|kitne|baje|khula|khul|band)\b/i,
    build: (ctx) => {
      const liveState = ctx.isOpen
        ? `Yes, *${ctx.brand}* is *OPEN* right now!`
        : `*${ctx.brand}* is currently *CLOSED*.${ctx.closedReason ? `\n${ctx.closedReason}` : ""}`;
      return `*1. Opening Status & Timings*\n${liveState}\nOpening Hours: ${ctx.hours}`;
    },
  },
  // 2. Address & Location
  {
    id: "address",
    pattern: /\b(address|addres|adress|locat|location|where|direction|directions|map|maps|reach|landmark|kaha|kahan|kidhar|pata|jagah|anisabad|beur|patna|harnichak)\b/i,
    build: (ctx) =>
      `*${ctx.brand} Address & Location*\n${ctx.address}\nNeed directions? Call ${BOOKING_SUPPORT_MOBILE} or ${BOOKING_SUPPORT_LANDLINE}.`,
  },
  // 3. Table Booking Contact & Procedure
  {
    id: "booking",
    pattern: /\b(book|booking|table|tables|reserve|reservation|seat|seats|prebook|pre-book)\b/i,
    build: (ctx) => {
      const floor = ctx.totalTables > 0 ? `\nLive Floor: ${ctx.availableTables} of ${ctx.totalTables} tables free right now.` : "";
      return (
        `*Table Booking Contact & Support (${ctx.brand})*${floor}\n` +
        `Call in this number for bookings:\n` +
        `• Mobile: ${BOOKING_SUPPORT_MOBILE}\n` +
        `• Landline: ${BOOKING_SUPPORT_LANDLINE}\n\n` +
        `Share your *Name, Date, Time, and Total Guests* to confirm your table.`
      );
    },
  },
  // 4. Party / Birthday / Anniversary / Corporate Event & Catering
  {
    id: "events",
    pattern: /\b(party|birthday|anniversary|event|celebration|celebrate|hall|banquet|gathering|corporate|decoration|catering|bulk|packages|package)\b/i,
    build: (ctx) =>
      `*Party, Birthday & Event Bookings*\n` +
      `We host birthday parties, anniversaries, and group events (dedicated packages are on pages 6–7 of our menu PDF).\n` +
      `Call in this number for bookings & event packages:\n` +
      `• Mobile / WhatsApp: ${BOOKING_SUPPORT_MOBILE}\n` +
      `• Landline: ${BOOKING_SUPPORT_LANDLINE}\n` +
      `You can also submit an event inquiry on ${ctx.baseUrl}.`,
  },
  // 5. Menu Web Link & Categories Overview (PDF is sent alongside automatically)
  {
    id: "menu",
    pattern: /\b(menu|pdf|dishes|dish|food|khana|khabar|card|item|items|eat|list|catalogue|catalog)\b/i,
    build: (ctx) => {
      const catText = ctx.categoryNames.length ? `\nCategories: ${ctx.categoryNames.join(", ")}` : "";
      const countText = ctx.totalMenuItems > 0 ? ` (${ctx.totalMenuItems} live items)` : "";
      return `*${ctx.brand} Menu${countText}*${catText}\nSearch dishes online: ${ctx.baseUrl}/menu\nPDF Menu: ${ctx.menuPdfUrl}`;
    },
  },
  // 6. Veg vs Non-Veg / Pure Veg / Cuisine Info
  {
    id: "dietary_veg",
    pattern: /\b(veg|nonveg|non-veg|vegetarian|pure veg|chicken|mutton|paneer|cuisine|indian|chinese|mughlai)\b/i,
    build: (ctx) =>
      `*Veg & Non-Veg Options*\n` +
      `We serve both *Veg* (${ctx.vegCount || "wide range of"} dishes) and *Non-Veg* (${ctx.nonVegCount || "wide range of"} dishes) across Indian, Tandoor & Kebabs, Biryani, Chinese, Thalis, and Café items.\nBrowse & filter online: ${ctx.baseUrl}/menu`,
  },
  // 7. Soups, Starters, Kebabs & Biryani / Thali / Chinese
  {
    id: "dishes_specific",
    pattern: /\b(soup|soups|starter|starters|kebab|kabab|tandoor|tikka|biryani|curry|curries|thali|naan|roti|noodles|manchurian|fried rice|coffee|tea|chai|mocktail|drink|drinks)\b/i,
    build: (ctx) =>
      `*Popular Sections on Our Menu*\n` +
      `• Soups, Tandoor Starters & Kebabs\n` +
      `• Biryani, Indian Curries, Breads & Thalis\n` +
      `• Chinese & Café / Beverages\n` +
      `View all items & prices here: ${ctx.baseUrl}/menu`,
  },
  // 8. Chef Specials & Recommended Dishes
  {
    id: "specials",
    pattern: /\b(special|specials|best|popular|famous|recommend|recommended|must try|favourite|favorite|top dish)\b/i,
    build: (ctx) => {
      if (ctx.chefSpecials.length > 0) {
        const list = ctx.chefSpecials.map((s) => `• ${s.name} — ₹${s.price}`).join("\n");
        return `*Chef's Specials at ${ctx.brand}*\n${list}\nFull menu: ${ctx.baseUrl}/menu`;
      }
      return `*Recommended Dishes*\nExplore our freshly prepared Kebabs, Biryani, Chinese platters, Thalis, and Café drinks on ${ctx.baseUrl}/menu.`;
    },
  },
  // 9. Price Range & Budget
  {
    id: "pricing",
    pattern: /\b(price|prices|cost|costly|cheap|cheapest|budget|affordable|starting|rate|rates|how much)\b/i,
    build: (ctx) => {
      const rangeNote =
        ctx.minPrice !== null && ctx.maxPrice !== null
          ? `Live menu items range from *₹${ctx.minPrice}* to *₹${ctx.maxPrice}*.`
          : `Welcome drinks start from ₹20 and soups from ₹89.`;
      return `*Menu Pricing*\n${rangeNote}\nAll prices are in INR (₹). View exact dish prices: ${ctx.baseUrl}/menu`;
    },
  },
  // 10. Offers, Coupons & Discounts
  {
    id: "offers",
    pattern: /\b(offer|offers|discount|discounts|coupon|coupons|promo|voucher|deal|deals|code)\b/i,
    build: (ctx) => {
      if (ctx.activeCoupons.length > 0) {
        const list = ctx.activeCoupons
          .map((c) => `• *${c.code}* — ${c.label}${c.minOrder > 0 ? ` (min order ₹${c.minOrder})` : ""}`)
          .join("\n");
        return `*Active Offers & Coupons*\n${list}\n_Note: Please apply or mention your coupon before bill generation._`;
      }
      return `*Offers & Coupons*\nNo public promo codes are active right now. When dining in, ask our staff or apply available coupons before your bill is generated.`;
    },
  },
  // 11. QR Code Ordering Procedure & Wait Time
  {
    id: "qr_ordering",
    pattern: /\b(qr|scan|how to order|order kaise|kaise order|ordering|wait|waiting|prep|ready|rush)\b/i,
    build: (ctx) => {
      const orderState = ctx.isOrderingEnabled
        ? "QR ordering is currently *active*."
        : "QR ordering is temporarily paused — please order directly with our staff.";
      return (
        `*How QR Table Ordering Works*\n` +
        `1. Scan the QR code on your dining table.\n` +
        `2. Browse the live menu, customize items, and place your order.\n` +
        `3. Our manager accepts it straight to the kitchen (Kitchen mode: ${ctx.rushMode}).\n` +
        `${orderState}`
      );
    },
  },
  // 12. Payment Methods
  {
    id: "payment",
    pattern: /\b(pay|payment|payments|upi|cash|card|gpay|phonepe|paytm|online pay)\b/i,
    build: () =>
      `*Payment Modes*\nPayment is collected at the restaurant after your meal. We accept *Cash* and *UPI* payments (GPay, PhonePe, Paytm, etc.).`,
  },
  // 13. GST, Taxes & WhatsApp Invoices
  {
    id: "billing_gst",
    pattern: /\b(gst|tax|taxes|service charge|bill|billing|invoice|receipt)\b/i,
    build: (ctx) =>
      `*Billing, GST & WhatsApp Invoice*\n` +
      `Your final bill covers all accepted orders, applicable GST (${ctx.taxPct}%)${ctx.serviceChargePct > 0 ? `, and ${ctx.serviceChargePct}% service charge` : ""}. ` +
      `Digital invoices with a downloadable PDF link are sent directly to your WhatsApp after billing.`,
  },
  // 14. Customization & Special Dietary Requests
  {
    id: "customization",
    pattern: /\b(spicy|mild|less oil|jain|garlic|onion|custom|customize|allergy|instruction|instructions|special request)\b/i,
    build: () =>
      `*Food Customization & Dietary Requests*\nYou can add special preparation notes (e.g. spice level or preferences) in the QR order screen or tell our server before ordering. Our kitchen accommodates requests wherever feasible.`,
  },
  // 15. Cancellation & Refund Policy
  {
    id: "cancellation",
    pattern: /\b(cancel|cancellation|refund|refunds|modify order|change order)\b/i,
    build: () =>
      `*Order Cancellation & Refund Policy*\nOnce an order is accepted and sent to the kitchen, it cannot be cancelled or refunded. If you need a quick change before kitchen prep starts, inform our floor manager immediately or call ${BOOKING_SUPPORT_MOBILE}.`,
  },
  // 16. Dine-In, Takeaway & Delivery
  {
    id: "delivery_takeaway",
    pattern: /\b(delivery|deliver|home delivery|takeaway|parcel|pack|dine in|dine-in|pickup|pick up|swiggy|zomato)\b/i,
    build: (ctx) =>
      `*Dine-In, Takeaway & Delivery*\n${ctx.brand} primarily serves fresh *Dine-In* meals via table QR ordering. For takeaway/parcel requests or local inquiries, please call ${BOOKING_SUPPORT_MOBILE} or ${BOOKING_SUPPORT_LANDLINE}.`,
  },
  // 17. Seating Capacity & Large Groups / Family Dining
  {
    id: "seating_family",
    pattern: /\b(family|group|friends|seating|capacity|tables count|how many tables|space)\b/i,
    build: (ctx) => {
      const cap =
        ctx.totalTables > 0
          ? `We have ${ctx.totalTables} tables (${ctx.totalSeats} total seats) — currently ${ctx.availableTables} tables free.`
          : `Comfortable family and group seating is available.`;
      return `*Family & Group Seating*\n${cap}\nCall in this number for bookings: ${BOOKING_SUPPORT_MOBILE} / ${BOOKING_SUPPORT_LANDLINE}.`;
    },
  },
  // 18. Contact Numbers, Helpline & Email
  {
    id: "contact",
    pattern: /\b(contact|phone|number|mobile|landline|call|email|helpline|support|manager|owner)\b/i,
    build: (ctx) =>
      `*Contact & Support (${ctx.brand})*\n` +
      `• Mobile / WhatsApp (Bookings): ${BOOKING_SUPPORT_MOBILE}\n` +
      `• Landline: ${BOOKING_SUPPORT_LANDLINE}\n` +
      `• Restaurant Phone: ${ctx.phone}\n` +
      `• Email: ${ctx.email}\n` +
      `• Address: ${ctx.address}`,
  },
  // 19. Reviews, Feedback & Complaints
  {
    id: "reviews",
    pattern: /\b(review|reviews|rating|ratings|star|stars|feedback|complaint|complain|issue|problem|suggest)\b/i,
    build: (ctx) => {
      const score =
        ctx.avgRating !== null
          ? `Guest Rating: *${ctx.avgRating} ★* across ${ctx.reviewCount} reviews.\n`
          : "";
      return `*Reviews & Feedback*\n${score}We value your feedback! Share any compliment or concern right here on WhatsApp, call ${BOOKING_SUPPORT_MOBILE}, or email ${ctx.email}.`;
    },
  },
  // 20. Privacy Policy & Terms
  {
    id: "legal",
    pattern: /\b(privacy|terms|policy|data|legal|conditions)\b/i,
    build: (ctx) =>
      `*Privacy Policy & Terms*\n• Privacy Policy: ${ctx.baseUrl}/privacy-policy\n• Terms & Conditions: ${ctx.baseUrl}/terms-and-conditions`,
  },
  // 21. Sunday, Holidays & Walk-in Availability
  {
    id: "sunday_holiday",
    pattern: /\b(sunday|weekend|holiday|holidays|festival|walk-in|walkin|appointment|prior booking)\b/i,
    build: (ctx) =>
      `*Weekends, Holidays & Walk-ins*\n` +
      `${ctx.brand} welcomes both walk-in guests and advance reservations during our hours (${ctx.hours}).\n` +
      `For busy evenings, weekends, or group tables, call in this number for bookings: ${BOOKING_SUPPORT_MOBILE} / ${BOOKING_SUPPORT_LANDLINE}.`,
  },
  // 22. Table Service (Waiter, Water, Cutlery, Quick Help)
  {
    id: "table_service",
    pattern: /\b(waiter|server|water|cutlery|spoon|fork|napkin|cleaning|clean|help at table)\b/i,
    build: () =>
      `*Table Service & Assistance*\n` +
      `Once seated at your table, scan your table QR code to request a *Waiter, Water, Cutlery, Cleaning, or your Final Bill* in one tap — our staff is alerted right away.`,
  },
  // 23. Room Service / Hotel Inquiries
  {
    id: "room_service",
    pattern: /\b(room service|hotel|stay|room|rooms)\b/i,
    build: (ctx) =>
      ctx.roomServiceEnabled
        ? `*Room Service*\nRoom service ordering is currently *enabled* at ${ctx.brand}. Scan your room QR code or call ${BOOKING_SUPPORT_MOBILE} / ${BOOKING_SUPPORT_LANDLINE} for assistance.`
        : `*Hotel & Room Service*\nWe currently focus on dine-in dining and event bookings. Call ${BOOKING_SUPPORT_MOBILE} or ${BOOKING_SUPPORT_LANDLINE} for any special inquiries.`,
  },
  // 24. Lunch, Dinner, Thalis & Combos
  {
    id: "thali_dinner_lunch",
    pattern: /\b(lunch|dinner|breakfast|brunch|meal|meals|combo|combos|platter|platters)\b/i,
    build: (ctx) =>
      `*Lunch, Dinner & Thalis (${ctx.brand})*\n` +
      `Join us during ${ctx.hours} for Soups, Tandoor Starters, Kebabs, Curries, Biryani, Chinese, Thalis, and Café beverages.\n` +
      `Full menu: ${ctx.baseUrl}/menu`,
  },
];

export function buildFaqWhatsAppReply(incomingText: string, ctx: LiveFaqContext): WhatsAppFaqResponse {
  const q = incomingText.trim();
  const matched = FAQ_RULES.filter((rule) => rule.pattern.test(q));
  const asksForMenuOrPdf = matched.some((m) => m.id === "menu" || m.id === "dishes_specific");

  if (matched.length > 0) {
    // Cap at 3 sections in a single reply so WhatsApp text stays readable
    const bodySections = matched.slice(0, 3).map((m) => m.build(ctx));
    const replyText = asksForMenuOrPdf && matched.length === 1 ? null : bodySections.join("\n\n");

    return {
      sendMenuPdf: asksForMenuOrPdf,
      menuPdfUrl: ctx.menuPdfUrl,
      menuPdfCaption: `*${ctx.brand} Full Menu PDF*\nBrowse or search online: ${ctx.baseUrl}/menu`,
      textReply: replyText,
    };
  }

  const quickStatus = ctx.isOpen ? `Open now (${ctx.hours})` : `Closed (${ctx.hours})`;
  return {
    sendMenuPdf: false,
    menuPdfUrl: ctx.menuPdfUrl,
    menuPdfCaption: "",
    textReply:
      `Welcome to *${ctx.brand}*!\n` +
      `• Status: ${quickStatus}\n` +
      `• Menu: ${ctx.baseUrl}/menu (reply *"menu"* to get the Menu PDF right here)\n` +
      `• Address: ${ctx.address}\n` +
      `• Call in this number for bookings: ${BOOKING_SUPPORT_MOBILE} | ${BOOKING_SUPPORT_LANDLINE}\n\n` +
      `You can ask me about: *menu, PDF, timing, open today, address, table booking, birthday/party, offers, veg/non-veg, payment/UPI, GST, or contact*.`,
  };
}
