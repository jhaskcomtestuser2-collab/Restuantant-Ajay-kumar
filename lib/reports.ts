// Pure report calculations (no database access) so they can be tested and reused.
//
// Definitions used everywhere in the admin panel:
//  - "Valid order"   = any order that was NOT rejected.
//  - "Order value"   = sum of valid orders' food subtotal (before tax, before discount).
//  - "Collected"     = money actually received = sum of payments (incl. tax / service charge).
//  - Days, hours and months are counted in India time (IST), not UTC.
import type {
  CategorySalesPoint,
  Expense,
  DailySalesPoint,
  Invoice,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  Payment,
  ReportsSummary,
  RestaurantTable,
} from "@/lib/types";
import { addDaysToKey, istDateKey, istHour, previousRange, type ResolvedDateRange } from "@/lib/report-range";

type ReportOrder = Order & { items?: OrderItem[] };

export type ReportInput = {
  range: ResolvedDateRange;
  orders: ReportOrder[];
  payments: Payment[];
  /** Invoices that belong to `payments` (looked up by invoice id). */
  paidInvoices: Invoice[];
  /** Invoices generated inside the period. */
  generatedInvoices: Invoice[];
  /** Ids of invoices (from generatedInvoices) that have a payment, at any time. */
  generatedInvoicePaidIds: Set<string>;
  tables: RestaurantTable[];
  categories: MenuCategory[];
  items: MenuItem[];
  previous?: { orders: Pick<Order, "status" | "subtotal">[]; payments: Pick<Payment, "amount">[] } | null;
  openSessions?: { count: number; amount: number };
  truncated?: boolean;
  now?: Date;
  /** Expenses dated inside the period (IST dates). */
  expenses?: Pick<Expense, "amount" | "category">[];
};

const KITCHEN_OPEN = new Set(["accepted", "sent_to_kitchen", "preparing"]);
const NON_VEG_KEYWORDS = ["chicken", "mutton", "fish", "egg", "prawn", "meat", "pork", "beef", "bacon", "wings", "non-veg", "nonveg"];

const money = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (value: number) => Math.round(value * 100) / 100;

function lineRevenue(item: OrderItem) {
  const qty = Math.max(0, money(item.quantity));
  const line = money(item.line_total);
  return { qty, revenue: line || money(item.unit_price) * qty };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayLabel(key: string) {
  return `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
}
function monthLabel(key: string) {
  return `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
}

export function computeReports(input: ReportInput): ReportsSummary {
  const { range, orders, payments, paidInvoices, generatedInvoices, generatedInvoicePaidIds, tables, categories, items } = input;
  const now = input.now ?? new Date();

  const validOrders = orders.filter((order) => order.status !== "rejected");
  const rejectedOrders = orders.filter((order) => order.status === "rejected");

  // ---- Menu lookups (by id first, then by name) ----
  const categoryNameById = new Map(categories.map((category) => [category.id, category.name]));
  const menuById = new Map(items.map((item) => [item.id, item]));
  const menuByName = new Map(items.map((item) => [item.name.trim().toLowerCase(), item]));
  const findMenuItem = (orderItem: OrderItem): MenuItem | undefined => {
    if (orderItem.menu_item_id && menuById.has(orderItem.menu_item_id)) return menuById.get(orderItem.menu_item_id);
    const name = (orderItem.item_name || "").trim().toLowerCase();
    return menuByName.get(name) ?? menuByName.get(name.replace(/\s*\([^)]*\)\s*$/, "").trim());
  };

  // ---- Dish, category & diet breakdown (valid orders only) ----
  const itemMap = new Map<string, { name: string; category_name: string; is_vegetarian: boolean; quantity: number; revenue: number; orders: Set<string> }>();
  const categoryMap = new Map<string, { items_count: number; revenue: number }>();
  let totalItemsSold = 0;
  let vegQty = 0, nonVegQty = 0, vegRev = 0, nonVegRev = 0;

  for (const order of validOrders) {
    for (const orderItem of order.items || []) {
      if (!orderItem?.item_name) continue;
      const { qty, revenue } = lineRevenue(orderItem);
      const menuItem = findMenuItem(orderItem);
      const categoryName = (menuItem && categoryNameById.get(menuItem.category_id)) || "Other";
      const isVeg = menuItem
        ? Boolean(menuItem.is_vegetarian)
        : !NON_VEG_KEYWORDS.some((keyword) => orderItem.item_name.toLowerCase().includes(keyword));

      totalItemsSold += qty;
      const current = itemMap.get(orderItem.item_name) ?? { name: orderItem.item_name, category_name: categoryName, is_vegetarian: isVeg, quantity: 0, revenue: 0, orders: new Set<string>() };
      current.quantity += qty;
      current.revenue += revenue;
      current.orders.add(order.id);
      itemMap.set(orderItem.item_name, current);

      const category = categoryMap.get(categoryName) ?? { items_count: 0, revenue: 0 };
      category.items_count += qty;
      category.revenue += revenue;
      categoryMap.set(categoryName, category);

      if (isVeg) { vegQty += qty; vegRev += revenue; } else { nonVegQty += qty; nonVegRev += revenue; }
    }
  }

  const itemSales = [...itemMap.values()]
    .map(({ orders: orderIds, ...rest }) => ({ ...rest, revenue: round2(rest.revenue), orders_count: orderIds.size }))
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity);

  const totalCategoryRevenue = [...categoryMap.values()].reduce((sum, c) => sum + c.revenue, 0);
  const category_sales: CategorySalesPoint[] = [...categoryMap.entries()]
    .map(([category_name, data]) => ({
      category_name,
      items_count: data.items_count,
      revenue: round2(data.revenue),
      percentage: totalCategoryRevenue > 0 ? Math.round((data.revenue / totalCategoryRevenue) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const catalogVegCount = items.filter((item) => item.is_vegetarian).length;
  const catalogNonVegCount = items.length - catalogVegCount;
  const catalogVegPct = items.length ? Math.round((catalogVegCount / items.length) * 100) : 0;
  const totalDietQty = vegQty + nonVegQty;
  const vegPct = totalDietQty ? Math.round((vegQty / totalDietQty) * 100) : 0;

  // ---- Table performance ----
  const tableMap = new Map<string, ReportsSummary["table_sales"][number]>();
  const tableNumbers = new Map(tables.map((table) => [table.id, table.table_number]));
  for (const order of validOrders) {
    const tableNumber = order.table_number || tableNumbers.get(order.table_id) || (order.table_id ? "Unknown Table" : "Takeaway / Direct");
    const current = tableMap.get(tableNumber) ?? { table_number: tableNumber, orders_count: 0, revenue: 0, collected: 0 };
    current.orders_count += 1;
    current.revenue += money(order.subtotal);
    tableMap.set(tableNumber, current);
  }
  const invoicesById = new Map(paidInvoices.map((invoice) => [invoice.id, invoice]));
  for (const payment of payments) {
    const invoice = invoicesById.get(payment.invoice_id);
    const tableNumber = invoice?.table_number || tableNumbers.get(invoice?.table_id ?? "") || "Unknown Table";
    const current = tableMap.get(tableNumber) ?? { table_number: tableNumber, orders_count: 0, revenue: 0, collected: 0 };
    current.collected += money(payment.amount);
    tableMap.set(tableNumber, current);
  }

  // ---- Hourly (IST, all 24 hours) ----
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, orders_count: 0, revenue: 0 }));
  for (const order of validOrders) {
    const bucket = hourly[istHour(order.created_at)];
    bucket.orders_count += 1;
    bucket.revenue += money(order.subtotal);
  }
  const hourly_sales = hourly.map((point) => {
    const h12 = point.hour % 12 === 0 ? 12 : point.hour % 12;
    return { ...point, revenue: round2(point.revenue), label: `${h12} ${point.hour >= 12 ? "PM" : "AM"}` };
  });

  // ---- Daily / monthly trend (IST) ----
  const orderDays = validOrders.map((order) => istDateKey(order.created_at));
  const paymentDays = payments.map((payment) => istDateKey(payment.paid_at));
  let firstKey = range.startKey;
  let lastKey = range.endKey;
  if (!firstKey || !lastKey) {
    const allKeys = [...orderDays, ...paymentDays].sort();
    firstKey = allKeys[0] ?? istDateKey(now);
    lastKey = istDateKey(now);
  }
  const spanDays = Math.round((Date.parse(lastKey) - Date.parse(firstKey)) / 86400000) + 1;
  const granularity: "day" | "month" = spanDays > 62 ? "month" : "day";
  const bucketKey = (dayKey: string) => (granularity === "month" ? dayKey.slice(0, 7) : dayKey);
  const trend = new Map<string, DailySalesPoint>();
  if (granularity === "day") {
    for (let key = firstKey; key <= lastKey; key = addDaysToKey(key, 1)) {
      trend.set(key, { key, label: dayLabel(key), orders_count: 0, order_value: 0, collected: 0 });
    }
  } else {
    for (let key = firstKey.slice(0, 7); key <= lastKey.slice(0, 7);) {
      trend.set(key, { key, label: monthLabel(key), orders_count: 0, order_value: 0, collected: 0 });
      const [y, m] = key.split("-").map(Number);
      key = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
    }
  }
  validOrders.forEach((order, index) => {
    const point = trend.get(bucketKey(orderDays[index]));
    if (!point) return;
    point.orders_count += 1;
    point.order_value += money(order.subtotal);
  });
  payments.forEach((payment, index) => {
    const point = trend.get(bucketKey(paymentDays[index]));
    if (point) point.collected += money(payment.amount);
  });
  const daily_sales = [...trend.values()].map((point) => ({ ...point, order_value: round2(point.order_value), collected: round2(point.collected) }));

  // ---- Money ----
  const sumBy = (list: Payment[], method?: string) => list.filter((p) => !method || p.method === method).reduce((sum, p) => sum + money(p.amount), 0);
  const collected = round2(sumBy(payments));
  const orderValue = round2(validOrders.reduce((sum, order) => sum + money(order.subtotal), 0));
  const paidBills = new Set(payments.map((payment) => payment.invoice_id)).size;

  const taxAndDiscounts = {
    total_tax_collected: round2(paidInvoices.reduce((sum, invoice) => sum + money(invoice.tax), 0)),
    total_discount_given: round2(paidInvoices.reduce((sum, invoice) => sum + money(invoice.discount), 0)),
    gross_subtotal: round2(paidInvoices.reduce((sum, invoice) => sum + money(invoice.subtotal), 0)),
    total_service_charge: round2(paidInvoices.reduce((sum, invoice) => sum + money(invoice.service_charge), 0)),
    total_billed: round2(paidInvoices.reduce((sum, invoice) => sum + money(invoice.grand_total), 0)),
  };

  const billsGenerated = generatedInvoices.length;
  const billsPaid = generatedInvoices.filter((invoice) => generatedInvoicePaidIds.has(invoice.id)).length;

  // ---- Previous period comparison ----
  let comparison: ReportsSummary["comparison"] = null;
  const prevRange = previousRange(range);
  if (input.previous && prevRange) {
    const prevValid = input.previous.orders.filter((order) => order.status !== "rejected");
    const prevValue = prevValid.reduce((sum, order) => sum + money(order.subtotal), 0);
    comparison = {
      label: prevRange.label,
      collected: round2(input.previous.payments.reduce((sum, payment) => sum + money(payment.amount), 0)),
      orders: prevValid.length,
      order_value: round2(prevValue),
      average_order_value: prevValid.length ? round2(prevValue / prevValid.length) : 0,
    };
  }

  const expenseMap = new Map<string, { amount: number; count: number }>();
  for (const expense of input.expenses ?? []) {
    const current = expenseMap.get(expense.category) ?? { amount: 0, count: 0 };
    current.amount += money(expense.amount);
    current.count += 1;
    expenseMap.set(expense.category, current);
  }
  const expenseTotal = round2([...expenseMap.values()].reduce((sum, e) => sum + e.amount, 0));

  return {
    expenses: {
      total: expenseTotal,
      count: (input.expenses ?? []).length,
      by_category: [...expenseMap.entries()].map(([category, e]) => ({ category, amount: round2(e.amount), count: e.count })).sort((a, b) => b.amount - a.amount),
    },
    net_after_expenses: round2(collected - expenseTotal),
    range: range.preset,
    period: { start_date: range.startKey, end_date: range.endKey, label: range.label, days: range.days },
    generated_at: now.toISOString(),
    today_sales: collected,
    collected_amount: collected,
    today_orders: validOrders.length,
    total_orders_placed: orders.length,
    order_value: orderValue,
    average_order_value: validOrders.length ? round2(orderValue / validOrders.length) : 0,
    average_bill_value: paidBills ? round2(collected / paidBills) : 0,
    paid_bills_count: paidBills,
    cancelled_orders: rejectedOrders.length,
    cancelled_value: round2(rejectedOrders.reduce((sum, order) => sum + money(order.subtotal), 0)),
    total_items_sold: totalItemsSold,
    active_tables_count: tables.filter((table) => table.status !== "available").length,
    total_tables_count: tables.length,
    payment_methods: { cash: round2(sumBy(payments, "cash")), upi: round2(sumBy(payments, "upi")), card: round2(sumBy(payments, "card")) },
    payment_counts: {
      cash: payments.filter((p) => p.method === "cash").length,
      upi: payments.filter((p) => p.method === "upi").length,
      card: payments.filter((p) => p.method === "card").length,
    },
    top_items: itemSales.slice(0, 10).map(({ name, quantity, revenue }) => ({ name, quantity, revenue })),
    item_sales: itemSales,
    table_sales: [...tableMap.values()].map((t) => ({ ...t, revenue: round2(t.revenue), collected: round2(t.collected) })).sort((a, b) => b.collected - a.collected || b.revenue - a.revenue),
    recent_cancelled: rejectedOrders.slice(0, 25) as Order[],
    hourly_sales,
    daily_sales,
    trend_granularity: granularity,
    category_sales,
    diet_breakdown: {
      veg_quantity: vegQty,
      non_veg_quantity: nonVegQty,
      veg_revenue: round2(vegRev),
      non_veg_revenue: round2(nonVegRev),
      veg_percentage: vegPct,
      non_veg_percentage: totalDietQty ? 100 - vegPct : 0,
      catalog_veg_count: catalogVegCount,
      catalog_non_veg_count: catalogNonVegCount,
      catalog_veg_percentage: catalogVegPct,
      catalog_non_veg_percentage: items.length ? 100 - catalogVegPct : 0,
      has_order_data: totalDietQty > 0,
    },
    tax_and_discounts: taxAndDiscounts,
    operational_metrics: {
      completed_orders: validOrders.filter((order) => order.status === "completed").length,
      open_kitchen_tickets: validOrders.filter((order) => KITCHEN_OPEN.has(order.status)).length,
      pending_approval: validOrders.filter((order) => order.status === "placed").length,
      rejection_rate: orders.length ? (rejectedOrders.length / orders.length) * 100 : 0,
      settlement_rate: billsGenerated ? (billsPaid / billsGenerated) * 100 : 0,
      bills_generated: billsGenerated,
      bills_paid: billsPaid,
      // Kept for backwards compatibility: now the average paid bill.
      revenue_per_served_table: paidBills ? round2(collected / paidBills) : 0,
    },
    comparison,
    outstanding: input.openSessions ? { open_sessions: input.openSessions.count, amount: round2(input.openSessions.amount) } : undefined,
    data_truncated: Boolean(input.truncated),
  };
}
