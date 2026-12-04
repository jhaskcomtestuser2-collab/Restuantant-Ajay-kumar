import { z } from "zod";
import type { Document } from "mongodb";
import { addDaysToKey, isValidDateKey, istDayStart } from "@/lib/report-range";

// Public reporting fields. Never project entire records (e.g. session tokens).
export const reportingFields = {
  categories: "id name display_order is_active",
  coupons: "id code title discount_type discount_value minimum_order_value used_count status customer_id customer_phone expires_at created_at",
  customer_visits: "id customer_id phone session_id payment_id amount visit_number visited_at",
  customers: "id phone name total_visits total_spent last_visit_at created_at",
  expenses: "id amount category payment_mode date paid_to note bill_number created_at updated_at",
  invoices: "id invoice_number table_id table_number session_id subtotal discount tax service_charge grand_total generated_at revisions_count items.item_name items.unit_price items.quantity items.line_total",
  items: "id name category_id description price price_label price_status is_vegetarian dietary_type is_available is_chef_special prep_time_minutes variants.name variants.price addons.name addons.price",
  orders: "id order_number table_id table_number session_id customer_name customer_phone status subtotal created_at updated_at items.item_name items.quantity items.unit_price items.line_total",
  payments: "id invoice_id method amount paid_at",
  prebookings: "id customer_name customer_phone customer_email event_type event_at guest_count status created_at updated_at confirmed_at completed_at cancelled_at menu_notes special_requests menu_items.name menu_items.quantity menu_items.unit_price payments.amount payments.method payments.kind payments.paid_at",
  reviews: "id table_id table_number customer_name rating comment created_at",
  service_requests: "id table_number type status notes created_at resolved_at",
  sessions: "id table_id session_number status opened_at closed_at running_total customer_phone customer_name",
  settings: "name hotel_name tagline address city state pincode phone email gst_number fssai_license tax_percentage service_charge_percentage currency opening_hours opening_time closing_time is_open closed_reason is_ordering_enabled room_service_enabled kitchen_rush_mode rush_prep_time_minutes updated_at",
  tables: "id table_number section floor seating_capacity is_room_service status is_ordering_enabled",
} as const;

const numeric = new Set("amount discount_value minimum_order_value used_count visit_number total_visits total_spent subtotal discount tax service_charge grand_total price prep_time_minutes items.quantity items.unit_price items.line_total variants.price addons.price payments.amount menu_items.quantity menu_items.unit_price revisions_count guest_count rating running_total seating_capacity tax_percentage service_charge_percentage rush_prep_time_minutes".split(" "));
const day = z.string().refine(isValidDateKey);
export const readQuerySchema = z.object({
  collection: z.enum(Object.keys(reportingFields) as [keyof typeof reportingFields, ...(keyof typeof reportingFields)[]]),
  operation: z.enum(["list", "count", "sum", "avg", "min", "max"]),
  fields: z.array(z.string()).max(8).default([]),
  filters: z.array(z.object({
    field: z.string(), op: z.enum(["eq", "ne", "gt", "gte", "lt", "lte", "contains"]),
    value: z.union([z.string().max(160), z.number(), z.boolean()]),
  })).max(8).default([]),
  period: z.object({ field: z.string(), start: day, end: day }).optional(),
  valueField: z.string().optional(),
  groupBy: z.string().optional(),
  sortBy: z.string().optional(),
  direction: z.enum(["asc", "desc"]).default("desc"),
  limit: z.number().int().min(1).max(25).default(10),
}).superRefine((q, ctx) => {
  const fields = new Set(reportingFields[q.collection].split(" "));
  const used = [...q.fields, ...q.filters.map(f => f.field), q.valueField, q.groupBy, q.period?.field];
  if (q.operation === "list") used.push(q.sortBy);
  const arrays = new Set(used.filter((f): f is string => Boolean(f?.includes("."))).map(f => f.split(".")[0]));
  const invalid = arrays.size > 1 || used.some(field => field !== undefined && !fields.has(field))
    || (q.operation === "list" && (!q.fields.length || q.groupBy || q.valueField))
    || (q.operation !== "list" && q.sortBy && q.sortBy !== "value" && q.sortBy !== q.groupBy)
    || (!["count", "list"].includes(q.operation) && !numeric.has(q.valueField ?? ""))
    || (q.period && (q.period.start > q.period.end || !/(?:_at|^date)$/.test(q.period.field)));
  if (invalid) ctx.addIssue({ code: "custom", message: "Unsupported reporting field or operation" });
});

export type ReadQuery = z.infer<typeof readQuerySchema>;

export function compileReadQuery(input: ReadQuery): Document[] {
  const q = readQuerySchema.parse(input);
  const pipeline: Document[] = [];
  const predicates = q.filters.map(f => ({
    [f.field]: f.op === "contains"
      ? { $regex: String(f.value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" }
      : { [`$${f.op}`]: f.value },
  }));
  const fields = [...q.fields, q.valueField, q.groupBy, q.sortBy, q.period?.field, ...q.filters.map(f => f.field)];
  const array = fields.find(f => f?.includes("."))?.split(".")[0];
  if (array && q.period?.field.startsWith(array + ".")) pipeline.push({ $unwind: "$" + array });
  if (q.period) {
    const { field, start, end } = q.period;
    const next = addDaysToKey(end, 1);
    pipeline.push({ $match: { [field]: { $gte: field === "date" ? start : istDayStart(start).toISOString(),
      $lt: field === "date" ? next : istDayStart(next).toISOString() } } });
  }
  if (array && !q.period?.field.startsWith(array + ".")) pipeline.push({ $unwind: "$" + array });
  if (predicates.length) pipeline.push({ $match: { $and: predicates } });
  const direction = q.direction === "asc" ? 1 : -1;
  if (q.operation === "list") {
    if (q.sortBy) pipeline.push({ $sort: { [q.sortBy]: direction, _id: 1 } });
    pipeline.push({ $limit: q.limit }, { $project: { _id: 0, ...Object.fromEntries(q.fields.map(f => [f.replaceAll(".", "_"), "$" + f])) } });
  } else {
    pipeline.push({ $group: { _id: q.groupBy ? "$" + q.groupBy : null,
      value: q.operation === "count" ? { $sum: 1 } : { [`$${q.operation}`]: "$" + q.valueField } } });
    pipeline.push({ $sort: q.sortBy && q.sortBy === q.groupBy ? { _id: direction } : { value: direction, _id: 1 } },
      { $limit: q.limit }, { $project: { _id: 0, ...(q.groupBy ? { group: "$_id" } : {}), value: 1 } });
  }
  return pipeline;
}
