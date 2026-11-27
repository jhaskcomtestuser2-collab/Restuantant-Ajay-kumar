"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { ReportsSummary } from "@/lib/types";
import { formatIstDateTime } from "@/lib/report-range";
import {
  ChipGroup,
  DateRangeFilter,
  Delta,
  EmptyState,
  ExportButton,
  Pagination,
  SearchInput,
  SelectFilter,
  StatCard,
  cx,
  downloadCsv,
  inr,
  rangeQuery,
  usePaged,
  type DateRangeValue,
} from "@/components/admin/AdminUI";

type TrendMetric = "collected" | "order_value" | "orders_count";

const PAYMENT_COLORS = { cash: "#257de0", upi: "#f47230", card: "#00b894" } as const;

// ---------------------------------------------------------------------------
// Bar chart (single series, hover tooltip, recessive grid)
// ---------------------------------------------------------------------------
function BarChart({
  data,
  format,
  height = 220,
  highlightMax = true,
  emptyText,
  labelStep,
}: {
  labelStep?: number;
  data: { key: string; label: string; value: number; detail?: string }[];
  format: (v: number) => string;
  height?: number;
  highlightMax?: boolean;
  emptyText: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value), 0);
  if (!data.length || max === 0) {
    return <div className="flex items-center justify-center rounded-2xl bg-stone-50 text-xs font-semibold text-stone-400" style={{ height }}>{emptyText}</div>;
  }
  const niceMax = (() => {
    const pow = Math.pow(10, Math.floor(Math.log10(max)));
    const steps = [1, 2, 2.5, 5, 10];
    for (const s of steps) if (s * pow >= max) return s * pow;
    return 10 * pow;
  })();
  const ticks = [niceMax, niceMax / 2, 0];
  const labelEvery = labelStep ?? Math.ceil(data.length / 10);
  const maxIndex = data.findIndex((d) => d.value === max);

  return (
    <div className="relative">
      <div className="flex gap-2">
        <div className="flex w-12 shrink-0 flex-col justify-between text-right text-[10px] font-semibold tabular-nums text-stone-400" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{format(t)}</span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height }}>
          {ticks.map((t, i) => (
            <div key={t} className={cx("absolute inset-x-0 border-t", i === ticks.length - 1 ? "border-stone-300" : "border-dashed border-stone-200")} style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => {
              const pct = (d.value / niceMax) * 100;
              const isMax = highlightMax && i === maxIndex;
              return (
                <div
                  key={d.key}
                  className="group relative flex h-full flex-1 cursor-default items-end justify-center"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  <div
                    className={cx("w-full max-w-[34px] rounded-t-[4px] transition-colors", hover === i ? "bg-[#c2410c]" : isMax ? "bg-[#ff7a00]" : "bg-[#fdba74]")}
                    style={{ height: d.value > 0 ? `max(${pct}%, 3px)` : 0 }}
                  />
                  {hover === i && (
                    <div className="pointer-events-none absolute bottom-full z-20 mb-2 whitespace-nowrap rounded-xl bg-stone-900 px-3 py-2 text-[11px] text-white shadow-lg" style={{ bottom: `${Math.min(pct, 85)}%` }}>
                      <div className="font-bold">{d.label}</div>
                      <div className="tabular-nums text-amber-200">{format(d.value)}</div>
                      {d.detail && <div className="text-stone-300">{d.detail}</div>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="ml-14 mt-1.5 flex gap-[2px]">
        {data.map((d, i) => (
          <span key={d.key} className="relative h-3.5 flex-1">
            {i % labelEvery === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-stone-400">{d.label}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

function HBar({ label, value, max, right, sub, color = "#ff7a00" }: { label: React.ReactNode; value: number; max: number; right: React.ReactNode; sub?: React.ReactNode; color?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="truncate font-bold text-stone-800">{label}</span>
        <span className="shrink-0 font-bold tabular-nums text-stone-900">{right}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-100">
        <div className="h-full rounded-full" style={{ width: `${max > 0 ? Math.max((value / max) * 100, value > 0 ? 2 : 0) : 0}%`, background: color }} />
      </div>
      {sub && <div className="text-[10.5px] text-stone-500">{sub}</div>}
    </div>
  );
}

function Card({ title, subtitle, children, actions, className }: { title: string; subtitle?: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={cx("adm-card p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-black text-stone-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------

export default function ReportsPanel({ tablesCount }: { tablesCount: number }) {
  const [range, setRange] = useState<DateRangeValue>({ preset: "today", startDate: "", endDate: "" });
  const [reports, setReports] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("collected");

  // dish table filters
  const [dishSearch, setDishSearch] = useState("");
  const [dishCategory, setDishCategory] = useState("all");
  const [dishDiet, setDishDiet] = useState<"all" | "veg" | "nonveg">("all");
  const [dishSort, setDishSort] = useState<"revenue" | "quantity" | "name">("revenue");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/reports?${rangeQuery(range)}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Unable to load the report.");
      setReports(data.reports);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load the report.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    const first = setTimeout(() => load(), 0);
    const id = setInterval(() => {
      if (!document.hidden) load(true);
    }, 30000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  const r = reports;
  const collected = r?.collected_amount ?? r?.today_sales ?? 0;
  const cmp = r?.comparison ?? null;

  const trendData = useMemo(() => (r?.daily_sales ?? []).map((d) => ({
    key: d.key,
    label: d.label,
    value: d[trendMetric],
    detail: trendMetric === "orders_count" ? `${inr(d.order_value)} order value` : `${d.orders_count} orders`,
  })), [r, trendMetric]);

  const hourlyData = useMemo(() => {
    const rows = r?.hourly_sales ?? [];
    const withData = rows.filter((h) => h.orders_count > 0).map((h) => h.hour);
    const from = Math.min(10, ...withData);
    const to = Math.max(23, ...withData);
    return rows.filter((h) => h.hour >= from && h.hour <= to).map((h) => ({ key: String(h.hour), label: h.label, value: h.orders_count, detail: `${inr(h.revenue)} order value` }));
  }, [r]);
  const peakHour = useMemo(() => (r?.hourly_sales ?? []).reduce<null | { label: string; orders_count: number }>((best, h) => (h.orders_count > (best?.orders_count ?? 0) ? h : best), null), [r]);

  const dishCategories = useMemo(() => [...new Set((r?.item_sales ?? []).map((i) => i.category_name))].sort(), [r]);
  const dishes = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return (r?.item_sales ?? [])
      .filter((i) => (!q || i.name.toLowerCase().includes(q)) && (dishCategory === "all" || i.category_name === dishCategory) && (dishDiet === "all" || (dishDiet === "veg") === i.is_vegetarian))
      .sort((a, b) => (dishSort === "name" ? a.name.localeCompare(b.name) : dishSort === "quantity" ? b.quantity - a.quantity : b.revenue - a.revenue));
  }, [r, dishSearch, dishCategory, dishDiet, dishSort]);
  const dishPage = usePaged(dishes, 12, `${dishSearch}|${dishCategory}|${dishDiet}|${dishSort}|${r?.period?.label}`);
  const dishTotalRevenue = (r?.item_sales ?? []).reduce((s, i) => s + i.revenue, 0);

  const tax = r?.tax_and_discounts;
  const ops = r?.operational_metrics;
  const pm = r?.payment_methods ?? { cash: 0, upi: 0, card: 0 };
  const pc = r?.payment_counts ?? { cash: 0, upi: 0, card: 0 };
  const payTotal = pm.cash + pm.upi + pm.card;
  const diet = r?.diet_breakdown;
  const maxCat = Math.max(...(r?.category_sales ?? []).map((c) => c.revenue), 0);
  const maxTable = Math.max(...(r?.table_sales ?? []).map((t) => t.revenue), 0);

  const exportSummary = () => {
    if (!r) return;
    const label = r.period?.label ?? "report";
    downloadCsv(`zcafe-report-${(r.period?.start_date ?? "all")}-${(r.period?.end_date ?? "time")}.csv`, ["Section", "Metric", "Value"], [
      ["Period", "Dates", label],
      ["Money", "Collected (paid bills, incl. tax)", collected],
      ["Money", "Order value (valid orders, before tax)", r.order_value ?? 0],
      ["Money", "Tax collected", tax?.total_tax_collected ?? 0],
      ["Money", "Discounts given", tax?.total_discount_given ?? 0],
      ["Money", "Service charge", tax?.total_service_charge ?? 0],
      ["Payments", "Cash", pm.cash],
      ["Payments", "UPI", pm.upi],
      ["Payments", "Card", pm.card],
      ["Orders", "Valid orders", r.today_orders],
      ["Orders", "Rejected orders", r.cancelled_orders],
      ["Orders", "Average order value", r.average_order_value],
      ["Bills", "Paid bills", r.paid_bills_count ?? 0],
      ["Bills", "Average bill", r.average_bill_value ?? 0],
      ["Expenses", "Expenses recorded", r.expenses?.total ?? 0],
      ...(r.expenses?.by_category ?? []).map((e) => ["Expenses", e.category, e.amount]),
      ["Profit", "Collected minus expenses", r.net_after_expenses ?? collected],
      ...(r.daily_sales ?? []).map((d) => ["Trend", d.key, `orders=${d.orders_count}; order_value=${d.order_value}; collected=${d.collected}`]),
      ...(r.item_sales ?? []).map((i) => ["Dish", i.name, `qty=${i.quantity}; value=${i.revenue}`]),
    ]);
  };

  return (
    <div className="w-full space-y-6 pt-6">
      {/* Header + filters */}
      <div className="adm-card overflow-hidden">
        <div className="flex flex-col gap-4 bg-gradient-to-br from-[#1c1917] via-[#1c1917] to-[#3b2414] p-5 text-white sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-300">Sales analytics</p>
            <h2 className="mt-1 font-display text-2xl font-black tracking-tight sm:text-3xl">Reports &amp; earnings</h2>
            <p className="mt-1 text-sm text-stone-300">
              {r?.period?.label ?? "…"} <span className="text-stone-500">·</span> India time (IST)
              {r?.generated_at && <span className="text-stone-500"> · updated {formatIstDateTime(r.generated_at)}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => load()} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20">
              <svg className={cx("h-3.5 w-3.5", loading && "animate-spin")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
              {loading ? "Loading…" : "Refresh"}
            </button>
            <button type="button" onClick={exportSummary} disabled={!r} className="inline-flex items-center gap-2 rounded-xl bg-[#ff7a00] px-3.5 py-2 text-xs font-black text-white hover:brightness-110 disabled:opacity-50">
              Export CSV
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4">
          <DateRangeFilter value={range} onChange={setRange} />
          {cmp && <span className="text-[11px] font-semibold text-stone-500">Compared with {cmp.label}</span>}
        </div>
      </div>

      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}
      {r?.data_truncated && <div className="adm-info">This period has a very large number of records; totals were capped at 50,000 rows. Choose a shorter range for exact numbers.</div>}

      {/* KPI cards */}
      <div className={cx("grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6", loading && !r && "animate-pulse")}>
        <StatCard tone="dark" label="Collected" value={inr(collected)} hint="paid bills, incl. tax" delta={cmp && <Delta current={collected} previous={cmp.collected} />} />
        <StatCard label="Order value" value={inr(r?.order_value)} hint="valid orders, before tax" delta={cmp && <Delta current={r?.order_value ?? 0} previous={cmp.order_value} />} />
        <StatCard label="Orders" value={(r?.today_orders ?? 0).toLocaleString("en-IN")} hint={`${r?.total_orders_placed ?? 0} placed in total`} delta={cmp && <Delta current={r?.today_orders ?? 0} previous={cmp.orders} />} />
        <StatCard label="Avg order value" value={inr(r?.average_order_value)} hint="order value ÷ orders" delta={cmp && <Delta current={r?.average_order_value ?? 0} previous={cmp.average_order_value} />} />
        <StatCard label="Avg bill" value={inr(r?.average_bill_value)} hint={`${r?.paid_bills_count ?? 0} paid bills`} />
        <StatCard tone={(r?.cancelled_orders ?? 0) > 0 ? "danger" : "default"} label="Rejected" value={(r?.cancelled_orders ?? 0).toLocaleString("en-IN")} hint={`${inr(r?.cancelled_value)} · ${(ops?.rejection_rate ?? 0).toFixed(1)}% of orders`} />
      </div>

      {/* Expenses and what is left */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Expenses" value={inr(r?.expenses?.total)} hint={`${r?.expenses?.count ?? 0} entries in Expense Desk`} />
        <StatCard tone={(r?.net_after_expenses ?? 0) < 0 ? "danger" : "default"} label="Collected − expenses" value={inr(r?.net_after_expenses ?? collected)} hint="money left after recorded expenses" />
        <StatCard label="Biggest expense" value={r?.expenses?.by_category?.[0] ? inr(r.expenses.by_category[0].amount) : "—"} hint={r?.expenses?.by_category?.[0]?.category ?? "no expenses recorded"} />
      </div>

      <div className="adm-info">
        <strong className="text-stone-800">How these numbers are counted:</strong> <b>Collected</b> is money actually received for bills paid in this period (food − discount + GST + service charge).{" "}
        <b>Order value</b> is the food value of all orders placed in this period that were not rejected, paid or not yet paid. Rejected orders are never counted in sales, orders or averages.
      </div>

      {/* Trend + money flow */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title={r?.trend_granularity === "month" ? "Monthly trend" : "Daily trend"}
          subtitle="Hover a bar for the exact figure"
          actions={
            <ChipGroup
              ariaLabel="Trend metric"
              value={trendMetric}
              onChange={setTrendMetric}
              options={[
                { value: "collected", label: "Collected" },
                { value: "order_value", label: "Order value" },
                { value: "orders_count", label: "Orders" },
              ]}
            />
          }
        >
          <BarChart data={trendData} format={(v) => (trendMetric === "orders_count" ? Math.round(v).toLocaleString("en-IN") : inr(v))} emptyText="No sales in this period" />
        </Card>

        <Card title="Money breakdown" subtitle="For bills paid in this period">
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between"><dt className="text-stone-600">Food value on paid bills</dt><dd className="font-bold tabular-nums">{inr(tax?.gross_subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-stone-600">− Discounts &amp; coupons</dt><dd className="font-bold tabular-nums text-rose-700">−{inr(tax?.total_discount_given)}</dd></div>
            <div className="flex justify-between"><dt className="text-stone-600">+ GST collected</dt><dd className="font-bold tabular-nums">{inr(tax?.total_tax_collected)}</dd></div>
            <div className="flex justify-between"><dt className="text-stone-600">+ Service charge</dt><dd className="font-bold tabular-nums">{inr(tax?.total_service_charge)}</dd></div>
            <div className="flex justify-between border-t border-dashed border-stone-300 pt-2.5 text-base"><dt className="font-black text-stone-900">= Collected</dt><dd className="font-black tabular-nums text-[#c2410c]">{inr(collected)}</dd></div>
            {Math.abs((tax?.total_billed ?? collected) - collected) > 1 && (
              <p className="text-[11px] text-amber-700">Bill totals ({inr(tax?.total_billed)}) differ from payments received. Check edited bills.</p>
            )}
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <dt className="text-[11px] font-black uppercase tracking-wider text-amber-800">Not yet paid (open tables now)</dt>
              <dd className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-xl font-black tabular-nums text-amber-900">{inr(r?.outstanding?.amount)}</span>
                <span className="text-xs font-semibold text-amber-800">{r?.outstanding?.open_sessions ?? 0} open table sessions</span>
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Payments, hourly, operations */}
      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Payment methods" subtitle={`${(pc.cash + pc.upi + pc.card).toLocaleString("en-IN")} payments received`}>
          {payTotal === 0 ? (
            <EmptyState title="No payments in this period" />
          ) : (
            <>
              <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Payment split">
                {(["cash", "upi", "card"] as const).map((m) => pm[m] > 0 && <div key={m} style={{ width: `${(pm[m] / payTotal) * 100}%`, background: PAYMENT_COLORS[m] }} />)}
              </div>
              <ul className="mt-4 space-y-3">
                {(["cash", "upi", "card"] as const).map((m) => (
                  <li key={m} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-bold text-stone-800">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: PAYMENT_COLORS[m] }} />
                      {m === "upi" ? "UPI" : m === "card" ? "Card" : "Cash"}
                      <span className="text-xs font-medium text-stone-500">{pc[m]} bills</span>
                    </span>
                    <span className="tabular-nums">
                      <b>{inr(pm[m])}</b> <span className="text-xs text-stone-500">{payTotal ? Math.round((pm[m] / payTotal) * 100) : 0}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card title="Busy hours" subtitle={peakHour ? `Peak: ${peakHour.label} (${peakHour.orders_count} orders)` : "Orders by hour of day (IST)"}>
          <BarChart data={hourlyData} height={170} labelStep={3} format={(v) => Math.round(v).toLocaleString("en-IN")} emptyText="No orders in this period" />
        </Card>

        <Card title="Operations" subtitle="Order status for orders placed in this period">
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              { label: "Awaiting approval", value: ops?.pending_approval ?? 0, cls: "text-amber-700" },
              { label: "In kitchen", value: ops?.open_kitchen_tickets ?? 0, cls: "text-violet-700" },
              { label: "Completed", value: ops?.completed_orders ?? 0, cls: "text-emerald-700" },
              { label: "Dishes sold", value: r?.total_items_sold ?? 0, cls: "text-stone-900" },
            ].map((x) => (
              <div key={x.label} className="rounded-2xl bg-stone-50 p-3">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-stone-500">{x.label}</div>
                <div className={cx("mt-1 font-display text-2xl font-black tabular-nums", x.cls)}>{x.value.toLocaleString("en-IN")}</div>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <HBar label="Bills paid" value={ops?.bills_paid ?? 0} max={ops?.bills_generated ?? 0} right={`${ops?.bills_paid ?? 0} / ${ops?.bills_generated ?? 0}`} sub={`${(ops?.settlement_rate ?? 0).toFixed(0)}% of bills generated in this period are paid`} color="#16805d" />
          </div>
          <p className="mt-3 text-[11px] text-stone-500">Tables busy right now: {r?.active_tables_count ?? 0} of {r?.total_tables_count ?? tablesCount}</p>
        </Card>
      </div>

      {/* Category + diet */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Sales by category" subtitle="Food value of valid orders">
          {(r?.category_sales ?? []).length === 0 ? (
            <EmptyState title="No dishes sold in this period" />
          ) : (
            <div className="grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
              {(r?.category_sales ?? []).map((c) => (
                <HBar key={c.category_name} label={c.category_name} value={c.revenue} max={maxCat} right={inr(c.revenue)} sub={`${c.items_count} dishes · ${c.percentage}% of sales`} />
              ))}
            </div>
          )}
        </Card>
        <Card title="Veg vs non-veg" subtitle="Dishes sold in this period">
          {!diet?.has_order_data ? (
            <EmptyState title="No dishes sold in this period" />
          ) : (
            <>
              <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
                <div className="bg-[#008a17]" style={{ width: `${diet.veg_percentage}%` }} />
                <div className="bg-[#c53935]" style={{ width: `${diet.non_veg_percentage}%` }} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase text-emerald-800"><span className="h-2 w-2 rounded-full bg-[#008a17]" />Veg</div>
                  <div className="mt-1 font-display text-2xl font-black text-stone-900">{diet.veg_percentage}%</div>
                  <div className="text-xs text-stone-600">{diet.veg_quantity} dishes · {inr(diet.veg_revenue)}</div>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase text-rose-800"><span className="h-2 w-2 rounded-full bg-[#c53935]" />Non-veg</div>
                  <div className="mt-1 font-display text-2xl font-black text-stone-900">{diet.non_veg_percentage}%</div>
                  <div className="text-xs text-stone-600">{diet.non_veg_quantity} dishes · {inr(diet.non_veg_revenue)}</div>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Dish table */}
      <Card
        title="Dish performance"
        subtitle={`${dishes.length} of ${(r?.item_sales ?? []).length} dishes`}
        actions={<ExportButton disabled={!dishes.length} onClick={() => downloadCsv("zcafe-dishes.csv", ["Dish", "Category", "Veg", "Quantity", "Orders", "Order value"], dishes.map((d) => [d.name, d.category_name, d.is_vegetarian ? "Veg" : "Non-veg", d.quantity, d.orders_count, d.revenue]))} />}
      >
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <SearchInput value={dishSearch} onChange={setDishSearch} placeholder="Search dish…" />
          <SelectFilter label="Category" value={dishCategory} onChange={setDishCategory} options={[{ value: "all", label: "All categories" }, ...dishCategories.map((c) => ({ value: c, label: c }))]} />
          <ChipGroup ariaLabel="Diet" value={dishDiet} onChange={setDishDiet} options={[{ value: "all", label: "All" }, { value: "veg", label: "Veg", dot: "bg-[#008a17]" }, { value: "nonveg", label: "Non-veg", dot: "bg-[#c53935]" }]} />
          <SelectFilter label="Sort" value={dishSort} onChange={setDishSort} options={[{ value: "revenue", label: "Highest value" }, { value: "quantity", label: "Most sold" }, { value: "name", label: "Name A–Z" }]} />
        </div>
        {dishes.length === 0 ? (
          <EmptyState title="No dishes match" text="Try another search, category or date range." />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-stone-100">
              <table className="adm-table">
                <thead>
                  <tr><th>#</th><th>Dish</th><th>Category</th><th className="num">Qty</th><th className="num">Orders</th><th className="num">Order value</th><th className="num">Share</th></tr>
                </thead>
                <tbody>
                  {dishPage.rows.map((d, i) => (
                    <tr key={d.name}>
                      <td className="text-xs font-bold text-stone-400">{(dishPage.page - 1) * 12 + i + 1}</td>
                      <td className="font-bold text-stone-900"><span className={cx("mr-2 inline-block h-2 w-2 rounded-full", d.is_vegetarian ? "bg-[#008a17]" : "bg-[#c53935]")} />{d.name}</td>
                      <td className="text-stone-600">{d.category_name}</td>
                      <td className="num font-bold">{d.quantity}</td>
                      <td className="num">{d.orders_count}</td>
                      <td className="num font-bold">{inr(d.revenue)}</td>
                      <td className="num text-stone-500">{dishTotalRevenue ? ((d.revenue / dishTotalRevenue) * 100).toFixed(1) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3"><Pagination page={dishPage.page} pageCount={dishPage.pageCount} onPage={dishPage.setPage} total={dishes.length} pageSize={12} /></div>
          </>
        )}
      </Card>

      {/* Tables + rejected */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Table performance" subtitle="Valid orders and their food value per table">
          {(r?.table_sales ?? []).length === 0 ? (
            <EmptyState title="No table orders in this period" />
          ) : (
            <div className="max-h-[420px] space-y-3.5 overflow-y-auto pr-1">
              {(r?.table_sales ?? []).map((t) => (
                <HBar key={t.table_number} label={t.table_number} value={t.revenue} max={maxTable} right={inr(t.revenue)} sub={`${t.orders_count} order${t.orders_count === 1 ? "" : "s"} · avg ${inr(t.orders_count ? t.revenue / t.orders_count : 0)}`} color="#257de0" />
              ))}
            </div>
          )}
        </Card>
        <Card title="Rejected orders" subtitle="Not counted in any sales figure">
          {(r?.recent_cancelled ?? []).length === 0 ? (
            <EmptyState title="No rejected orders" text="Great, nothing was rejected in this period." />
          ) : (
            <ul className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto pr-1">
              {(r?.recent_cancelled ?? []).map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <div className="font-bold text-stone-900">#ORD-{o.order_number} <span className="font-semibold text-stone-500">· {o.table_number || "Table"}</span></div>
                    <div className="text-xs text-stone-500">{(o.items ?? []).map((i) => `${i.quantity}× ${i.item_name}`).join(", ") || "No items"}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold tabular-nums text-rose-700">{inr(o.subtotal)}</div>
                    <div className="text-[11px] text-stone-400">{formatIstDateTime(o.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
