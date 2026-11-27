"use client";

// Small shared building blocks for the admin workspace: filter bars, date range
// picker, stat cards, pagination and CSV export. Keeps every tab consistent.
import React, { useState } from "react";
import { DATE_RANGE_PRESETS, istDateKey, resolveDateRange, type DateRangePreset } from "@/lib/report-range";

export type DateRangeValue = { preset: DateRangePreset; startDate: string; endDate: string };

export const DEFAULT_RANGE: DateRangeValue = { preset: "today", startDate: "", endDate: "" };

export function rangeQuery(value: DateRangeValue) {
  const params = new URLSearchParams({ range: value.preset });
  if (value.preset === "custom") {
    params.set("start_date", value.startDate);
    params.set("end_date", value.endDate);
  }
  return params.toString();
}

export function rangeLabel(value: DateRangeValue) {
  try {
    return resolveDateRange(value.preset, value).label;
  } catch {
    return "Custom range";
  }
}

/** Resolves a range to UTC bounds for client-side filtering. */
export function rangeBounds(value: DateRangeValue) {
  try {
    return resolveDateRange(value.preset, value);
  } catch {
    return resolveDateRange("all");
  }
}

export const inr = (value: number | undefined | null, digits = 0) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

// ---------------------------------------------------------------------------

export function DateRangeFilter({
  value,
  onChange,
  presets = DATE_RANGE_PRESETS.map((p) => p.value),
  compact = false,
}: {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  presets?: DateRangePreset[];
  compact?: boolean;
}) {
  const [draftStart, setDraftStart] = useState(value.startDate);
  const [draftEnd, setDraftEnd] = useState(value.endDate);
  const [showCustom, setShowCustom] = useState(value.preset === "custom");
  const today = istDateKey(new Date());

  const options = DATE_RANGE_PRESETS.filter((p) => presets.includes(p.value));
  const canApply = Boolean(draftStart && draftEnd && draftStart <= draftEnd);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="adm-segment" role="group" aria-label="Date range">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === "custom" ? showCustom || value.preset === "custom" : value.preset === option.value}
            onClick={() => {
              if (option.value === "custom") {
                setShowCustom(true);
                if (!draftStart || !draftEnd) {
                  setDraftStart(today);
                  setDraftEnd(today);
                }
                return;
              }
              setShowCustom(false);
              onChange({ preset: option.value, startDate: "", endDate: "" });
            }}
            className={cx("adm-segment-btn", (option.value === "custom" ? showCustom || value.preset === "custom" : value.preset === option.value) && "is-active", compact && "!px-2.5")}
          >
            {option.label}
          </button>
        ))}
      </div>
      {showCustom && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-2 py-1.5 shadow-xs">
          <input aria-label="From date" type="date" value={draftStart} max={draftEnd || today} onChange={(e) => setDraftStart(e.target.value)} className="adm-input !py-1.5 !w-auto" />
          <span className="text-xs font-bold text-stone-400">to</span>
          <input aria-label="To date" type="date" value={draftEnd} min={draftStart || undefined} max={today} onChange={(e) => setDraftEnd(e.target.value)} className="adm-input !py-1.5 !w-auto" />
          <button type="button" disabled={!canApply} onClick={() => onChange({ preset: "custom", startDate: draftStart, endDate: draftEnd })} className="adm-btn-dark !py-1.5">
            Apply
          </button>
        </div>
      )}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={cx("relative min-w-[200px] flex-1 sm:flex-none sm:w-64", className)}>
      <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="adm-input !pl-9" />
    </div>
  );
}

export function SelectFilter<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
      <span className="hidden sm:inline">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)} className="adm-input !w-auto !py-2 font-bold normal-case tracking-normal text-stone-800">
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function ChipGroup<T extends string>({ value, onChange, options, ariaLabel }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number; dot?: string }[]; ariaLabel: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cx("adm-chip", value === o.value && "is-active")}>
          {o.dot && <span className={cx("h-2 w-2 rounded-full", o.dot)} />}
          <span>{o.label}</span>
          {typeof o.count === "number" && <span className="adm-chip-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function FilterBar({ children, resultText, onClear, canClear }: { children: React.ReactNode; resultText?: string; onClear?: () => void; canClear?: boolean }) {
  return (
    <div className="adm-card flex flex-col gap-3 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      {(resultText || (onClear && canClear)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-xs text-stone-500">
          <span className="font-semibold">{resultText}</span>
          {onClear && canClear && (
            <button type="button" onClick={onClear} className="font-bold text-[#ff7a00] hover:underline">
              Clear all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Delta({ current, previous, invert = false }: { current: number; previous: number | undefined | null; invert?: boolean }) {
  if (previous === undefined || previous === null) return null;
  if (previous === 0 && current === 0) return <span className="adm-delta text-stone-400">no change</span>;
  if (previous === 0) return <span className="adm-delta bg-emerald-50 text-emerald-700">new</span>;
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const up = pct >= 0;
  const good = invert ? !up : up;
  return (
    <span className={cx("adm-delta", good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")} title={`Previous period: ${previous.toLocaleString("en-IN")}`}>
      {up ? "▲" : "▼"} {Math.abs(pct) >= 100 ? Math.round(Math.abs(pct)) : Math.abs(pct).toFixed(1)}%
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  delta,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "default" | "dark" | "warn" | "danger" | "good";
  delta?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    default: "bg-white border-stone-200/80",
    dark: "bg-gradient-to-br from-[#1c1917] to-[#0c0a09] border-[#d4af37]/40 text-white",
    warn: "bg-amber-50 border-amber-300",
    danger: "bg-rose-50/60 border-rose-200",
    good: "bg-emerald-50/60 border-emerald-200",
  };
  const dark = tone === "dark";
  return (
    <div className={cx("adm-stat", tones[tone])}>
      <div className="flex items-start justify-between gap-2">
        <span className={cx("text-[10.5px] font-black uppercase tracking-[0.12em]", dark ? "text-amber-300" : "text-stone-500")}>{label}</span>
        {icon && <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", dark ? "bg-white/10 text-amber-300" : "bg-stone-100 text-stone-600")}>{icon}</span>}
      </div>
      <div className={cx("mt-2 truncate font-display text-[26px] font-black leading-tight tabular-nums", dark ? "text-amber-200" : "text-stone-900")}>{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {delta}
        {hint && <span className={cx("text-[11px] font-medium", dark ? "text-stone-400" : "text-stone-500")}>{hint}</span>}
      </div>
    </div>
  );
}

export function Pagination({ page, pageCount, onPage, total, pageSize }: { page: number; pageCount: number; onPage: (p: number) => void; total: number; pageSize: number }) {
  if (total === 0) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-stone-500">
      <span className="font-semibold">
        Showing {first}–{last} of {total.toLocaleString("en-IN")}
      </span>
      {pageCount > 1 && (
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onPage(Math.max(1, page - 1))} disabled={page <= 1} className="adm-btn-light">
            ← Prev
          </button>
          <span className="px-2 font-bold text-stone-700">
            {page} / {pageCount}
          </span>
          <button type="button" onClick={() => onPage(Math.min(pageCount, page + 1))} disabled={page >= pageCount} className="adm-btn-light">
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

export function usePaged<T>(rows: T[], pageSize: number, resetKey: string) {
  // The page resets to 1 whenever the filters (resetKey) change.
  const [state, setState] = useState<{ key: string; page: number }>({ key: resetKey, page: 1 });
  const page = state.key === resetKey ? state.page : 1;
  const setPage = (p: number) => setState({ key: resetKey, page: p });
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  return {
    page: safePage,
    pageCount,
    setPage,
    rows: rows.slice((safePage - 1) * pageSize, safePage * pageSize),
  };
}

export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = [header, ...rows].map((row) => row.map(escape).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="adm-btn-light">
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Export CSV
    </button>
  );
}

export function SectionHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
      <div>
        {eyebrow && <p className="text-[11px] font-black uppercase tracking-[.2em] text-[#ff7a00]">{eyebrow}</p>}
        <h2 className="mt-1 font-display text-2xl font-black tracking-tight text-stone-900">{title}</h2>
        {description && <p className="mt-1 max-w-2xl text-sm text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-200 bg-orange-50 text-lg text-[#ff7a00]">∅</div>
      <p className="mt-3 text-sm font-bold text-stone-800">{title}</p>
      {text && <p className="mt-1 max-w-sm text-xs leading-5 text-stone-500">{text}</p>}
    </div>
  );
}

export const ORDER_STATUS_META: Record<string, { label: string; cls: string; dot: string }> = {
  placed: { label: "Awaiting approval", cls: "bg-amber-100 text-amber-900 border-amber-300", dot: "bg-amber-500" },
  accepted: { label: "Accepted", cls: "bg-sky-100 text-sky-900 border-sky-300", dot: "bg-sky-500" },
  sent_to_kitchen: { label: "Sent to kitchen", cls: "bg-sky-100 text-sky-900 border-sky-300", dot: "bg-sky-500" },
  preparing: { label: "Cooking", cls: "bg-violet-100 text-violet-900 border-violet-300", dot: "bg-violet-500" },
  ready: { label: "Ready", cls: "bg-emerald-100 text-emerald-900 border-emerald-300", dot: "bg-emerald-500" },
  completed: { label: "Completed", cls: "bg-stone-100 text-stone-700 border-stone-200", dot: "bg-stone-400" },
  rejected: { label: "Rejected", cls: "bg-rose-100 text-rose-800 border-rose-200", dot: "bg-rose-500" },
};

export function StatusBadge({ status }: { status: string }) {
  const meta = ORDER_STATUS_META[status] ?? { label: status, cls: "bg-stone-100 text-stone-700 border-stone-200", dot: "bg-stone-400" };
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold", meta.cls)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}
