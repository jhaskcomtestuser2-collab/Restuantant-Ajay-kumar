"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { EXPENSE_CATEGORIES, type Expense, type ExpensePaymentMode } from "@/lib/types";
import { formatIstDateTime, istDateKey } from "@/lib/report-range";
import {
  ChipGroup,
  DateRangeFilter,
  EmptyState,
  ExportButton,
  FilterBar,
  Pagination,
  SearchInput,
  SectionHeader,
  SelectFilter,
  StatCard,
  cx,
  downloadCsv,
  inr,
  rangeLabel,
  rangeQuery,
  usePaged,
  type DateRangeValue,
} from "@/components/admin/AdminUI";

const MODES: { value: ExpensePaymentMode; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank", label: "Bank transfer" },
];
const modeLabel = (m: string) => MODES.find((x) => x.value === m)?.label ?? m;

type Draft = { date: string; category: string; amount: string; payment_mode: ExpensePaymentMode; paid_to: string; bill_number: string; note: string };
const emptyDraft = (): Draft => ({ date: istDateKey(new Date()), category: EXPENSE_CATEGORIES[0], amount: "", payment_mode: "cash", paid_to: "", bill_number: "", note: "" });

function formatDay(key: string) {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export default function ExpensesPanel({ onToast }: { onToast?: (msg: string) => void }) {
  const [range, setRange] = useState<DateRangeValue>({ preset: "month", startDate: "", endDate: "" });
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [mode, setMode] = useState<"all" | ExpensePaymentMode>("all");
  const [sort, setSort] = useState<"date_desc" | "date_asc" | "amount_desc" | "amount_asc">("date_desc");

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/expenses?${rangeQuery(range)}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not load expenses.");
      setExpenses(data.expenses || []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load expenses.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    const t = setTimeout(() => load(), 0);
    return () => clearTimeout(t);
  }, [load, reload]);

  const categories = useMemo(() => [...new Set([...EXPENSE_CATEGORIES, ...expenses.map((e) => e.category)])], [expenses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => (category === "all" || e.category === category) && (mode === "all" || e.payment_mode === mode))
      .filter((e) => !q || [e.category, e.paid_to, e.note, e.bill_number, String(e.amount)].filter(Boolean).join(" ").toLowerCase().includes(q))
      .sort((a, b) => {
        if (sort === "amount_desc") return b.amount - a.amount;
        if (sort === "amount_asc") return a.amount - b.amount;
        const c = a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at);
        return sort === "date_asc" ? c : -c;
      });
  }, [expenses, search, category, mode, sort]);
  const paged = usePaged(filtered, 20, `${search}|${category}|${mode}|${sort}|${rangeQuery(range)}`);

  const total = filtered.reduce((s, e) => s + e.amount, 0);
  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    filtered.forEach((e) => m.set(e.category, (m.get(e.category) || 0) + e.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [filtered]);
  const cashTotal = filtered.filter((e) => e.payment_mode === "cash").reduce((s, e) => s + e.amount, 0);
  const days = new Set(filtered.map((e) => e.date)).size;
  const maxCat = byCategory[0]?.[1] ?? 0;
  const filtersActive = search.trim() !== "" || category !== "all" || mode !== "all" || sort !== "date_desc";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const amount = Number(draft.amount);
    if (!draft.date) return setFormError("Choose the date.");
    if (!Number.isFinite(amount) || amount <= 0) return setFormError("Enter an amount greater than ₹0.");
    setSaving(true);
    try {
      const res = await fetch("/api/expenses", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(editingId ? { id: editingId } : {}), ...draft, amount }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not save the expense.");
      onToast?.(editingId ? "Expense updated" : `Expense of ${inr(amount)} saved`);
      setDraft({ ...emptyDraft(), date: draft.date, payment_mode: draft.payment_mode });
      setEditingId(null);
      setReload((n) => n + 1);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save the expense.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (e: Expense) => {
    setEditingId(e.id);
    setFormError(null);
    setDraft({ date: e.date, category: e.category, amount: String(e.amount), payment_mode: e.payment_mode, paid_to: e.paid_to || "", bill_number: e.bill_number || "", note: e.note || "" });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    try {
      const res = await fetch(`/api/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Could not delete.");
      onToast?.("Expense deleted");
      setConfirmDeleteId(null);
      if (editingId === id) { setEditingId(null); setDraft(emptyDraft()); }
      setReload((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete.");
    }
  };

  return (
    <div className="w-full space-y-5 pt-6">
      <SectionHeader
        eyebrow="Expense desk"
        title="Expenses"
        description="Record every rupee spent: groceries, gas, salaries, rent, repairs. Reports subtract these from money collected to show your profit."
        actions={
          <ExportButton
            disabled={!filtered.length}
            onClick={() => downloadCsv(`zcafe-expenses-${istDateKey(new Date())}.csv`, ["Date", "Category", "Amount", "Paid by", "Paid to", "Bill / ref no.", "Note", "Recorded by", "Recorded at (IST)"], filtered.map((e) => [e.date, e.category, e.amount, modeLabel(e.payment_mode), e.paid_to || "", e.bill_number || "", e.note || "", e.created_by || "", formatIstDateTime(e.created_at)]))}
          />
        }
      />

      <div className="grid gap-5 xl:grid-cols-[400px_1fr]">
        {/* Entry form */}
        <form onSubmit={submit} className={cx("adm-card space-y-3.5 p-5 xl:sticky xl:top-4 xl:self-start", editingId && "ring-2 ring-[#ff7a00]")}>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-black text-stone-900">{editingId ? "Edit expense" : "Add an expense"}</h3>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setDraft(emptyDraft()); setFormError(null); }} className="text-xs font-bold text-stone-500 hover:text-stone-900">
                Cancel edit
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              Date
              <input id="expense-date" type="date" required max={istDateKey(new Date())} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className="adm-input normal-case tracking-normal" />
            </label>
            <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              Amount (₹)
              <input id="expense-amount" type="number" inputMode="decimal" min="0.01" step="0.01" required placeholder="0" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} className="adm-input text-base font-black normal-case tracking-normal" />
            </label>
          </div>
          <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
            Category
            <select id="expense-category" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="adm-input font-bold normal-case tracking-normal">
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <div className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
            Paid by
            <div className="flex flex-wrap gap-1.5 normal-case tracking-normal">
              {MODES.map((m) => (
                <button key={m.value} type="button" aria-pressed={draft.payment_mode === m.value} onClick={() => setDraft({ ...draft, payment_mode: m.value })} className={cx("adm-chip", draft.payment_mode === m.value && "is-active")}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              Paid to
              <input id="expense-paid-to" type="text" maxLength={120} placeholder="Vendor / person" value={draft.paid_to} onChange={(e) => setDraft({ ...draft, paid_to: e.target.value })} className="adm-input normal-case tracking-normal" />
            </label>
            <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              Bill / ref no.
              <input id="expense-bill" type="text" maxLength={60} placeholder="Optional" value={draft.bill_number} onChange={(e) => setDraft({ ...draft, bill_number: e.target.value })} className="adm-input normal-case tracking-normal" />
            </label>
          </div>
          <label className="grid gap-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
            Note
            <textarea id="expense-note" rows={2} maxLength={500} placeholder="e.g. 10 kg onion, 5 kg tomato" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} className="adm-input resize-none normal-case tracking-normal" />
          </label>
          {formError && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">{formError}</p>}
          <button type="submit" disabled={saving} className="w-full rounded-2xl bg-[#ff7a00] py-3 text-sm font-black text-white shadow-md shadow-[#ff7a00]/20 transition hover:brightness-110 disabled:opacity-50">
            {saving ? "Saving…" : editingId ? "Save changes" : "Add expense"}
          </button>
        </form>

        {/* Summary + list */}
        <div className="min-w-0 space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard tone="dark" label="Total spent" value={inr(total)} hint={rangeLabel(range)} />
            <StatCard label="Entries" value={filtered.length} hint={`${days} day${days === 1 ? "" : "s"}`} />
            <StatCard label="Paid in cash" value={inr(cashTotal)} hint="comes out of the cash drawer" />
            <StatCard label="Per day" value={inr(days ? total / days : 0)} hint="average on days with expenses" />
          </div>

          {byCategory.length > 0 && (
            <section className="adm-card p-5">
              <h3 className="mb-3 font-display text-base font-black text-stone-900">Where the money went</h3>
              <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {byCategory.map(([cat, amt]) => (
                  <button key={cat} type="button" onClick={() => setCategory(category === cat ? "all" : cat)} className="space-y-1 text-left">
                    <div className="flex items-baseline justify-between gap-3 text-xs">
                      <span className={cx("truncate font-bold", category === cat ? "text-[#c2410c]" : "text-stone-800")}>{cat}</span>
                      <span className="shrink-0 font-bold tabular-nums text-stone-900">{inr(amt)} <span className="font-medium text-stone-400">{total ? Math.round((amt / total) * 100) : 0}%</span></span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                      <div className="h-full rounded-full bg-[#c53935]" style={{ width: `${maxCat ? (amt / maxCat) * 100 : 0}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          <FilterBar
            resultText={loading ? "Loading…" : `${filtered.length} of ${expenses.length} expenses in ${rangeLabel(range)}`}
            canClear={filtersActive}
            onClear={() => { setSearch(""); setCategory("all"); setMode("all"); setSort("date_desc"); }}
          >
            <DateRangeFilter value={range} onChange={setRange} />
            <div className="flex w-full flex-wrap items-center gap-2.5">
              <SearchInput value={search} onChange={setSearch} placeholder="Vendor, note, bill no…" />
              <SelectFilter label="Category" value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))]} />
              <SelectFilter label="Sort" value={sort} onChange={setSort} options={[{ value: "date_desc", label: "Newest first" }, { value: "date_asc", label: "Oldest first" }, { value: "amount_desc", label: "Highest amount" }, { value: "amount_asc", label: "Lowest amount" }]} />
            </div>
            <ChipGroup ariaLabel="Paid by" value={mode} onChange={setMode} options={[{ value: "all", label: "All modes" }, ...MODES.map((m) => ({ value: m.value, label: m.label }))]} />
          </FilterBar>

          {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}

          <div className="adm-card overflow-hidden">
            {filtered.length === 0 ? (
              <EmptyState title={loading ? "Loading expenses…" : "No expenses here yet"} text="Add your first expense with the form. It appears here and in Reports straight away." />
            ) : (
              <div className="overflow-x-auto">
                <table className="adm-table">
                  <thead>
                    <tr><th>Date</th><th>Category</th><th>Details</th><th className="num">Amount</th><th /></tr>
                  </thead>
                  <tbody>
                    {paged.rows.map((e) => (
                      <tr key={e.id} className={editingId === e.id ? "bg-orange-50" : undefined}>
                        <td className="whitespace-nowrap text-xs font-bold text-stone-700">{formatDay(e.date)}</td>
                        <td className="whitespace-nowrap font-bold text-stone-900">{e.category}</td>
                        <td className="min-w-[150px] text-xs text-stone-600">
                          {e.paid_to && <div className="font-semibold text-stone-800">{e.paid_to}{e.bill_number && <span className="ml-1.5 font-mono text-stone-400">#{e.bill_number}</span>}</div>}
                          {!e.paid_to && e.bill_number && <div className="font-mono text-stone-400">#{e.bill_number}</div>}
                          {e.note && <div>{e.note}</div>}
                          <div className="mt-0.5 text-[10.5px] text-stone-400">Added {formatIstDateTime(e.created_at)}{e.created_by ? ` by ${e.created_by}` : ""}</div>
                        </td>
                        <td className="num whitespace-nowrap">
                          <div className="font-black text-stone-900">{inr(e.amount, e.amount % 1 ? 2 : 0)}</div>
                          <div className="text-[11px] font-semibold text-stone-500">{modeLabel(e.payment_mode)}</div>
                        </td>
                        <td className="whitespace-nowrap text-right">
                          {confirmDeleteId === e.id ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-rose-700">Delete?</span>
                              <button type="button" onClick={() => remove(e.id)} className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white">Yes</button>
                              <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-bold text-stone-600">No</button>
                            </span>
                          ) : (
                            <span className="inline-flex gap-1.5">
                              <button type="button" onClick={() => startEdit(e)} className="adm-btn-light !py-1">Edit</button>
                              <button type="button" onClick={() => setConfirmDeleteId(e.id)} className="adm-btn-light !py-1 hover:!border-rose-400 hover:!text-rose-600">Delete</button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <Pagination page={paged.page} pageCount={paged.pageCount} onPage={paged.setPage} total={filtered.length} pageSize={20} />
        </div>
      </div>
    </div>
  );
}
