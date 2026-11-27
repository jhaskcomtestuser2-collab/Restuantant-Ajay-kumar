"use client";

import React, { useCallback, useEffect, useState } from "react";
import { formatIstDateTime } from "@/lib/report-range";
import { inr } from "@/components/admin/AdminUI";

type Health = {
  mismatched: { invoice_id: string; invoice_number: string; session_id: string; table_number: string; grand_total: number; paid_amount: number; balance: number; method: string; paid_at: string; revisions_count: number }[];
  long_open: { session_id: string; session_number: number; table_number: string; opened_at: string; hours_open: number; status: string }[];
  paid_but_open: { session_id: string; session_number: number; table_number: string; opened_at: string }[];
  open_hours_threshold: number;
};

/** Read-only billing warnings shown on the dashboard and billing tab. */
export default function BillingHealthAlerts({ onOpenSession, compact = false }: { onOpenSession?: (sessionId: string) => void; compact?: boolean }) {
  const [health, setHealth] = useState<Health | null>(null);
  const [expanded, setExpanded] = useState(!compact);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/health", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setHealth(data.health);
    } catch {
      /* warnings are best-effort */
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => load(), 0);
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 60000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  if (!health) return null;
  const total = health.mismatched.length + health.long_open.length + health.paid_but_open.length;
  if (total === 0) return null;

  return (
    <section className="rounded-3xl border-2 border-rose-300 bg-gradient-to-br from-rose-50 to-amber-50 p-5 shadow-sm" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-600 text-lg font-black text-white">!</span>
          <div>
            <h3 className="font-display text-base font-black text-rose-950">Billing needs attention ({total})</h3>
            <p className="text-xs text-rose-900/80">
              {health.mismatched.length > 0 && `${health.mismatched.length} bill${health.mismatched.length > 1 ? "s" : ""} where payment ≠ bill total. `}
              {health.paid_but_open.length > 0 && `${health.paid_but_open.length} paid table${health.paid_but_open.length > 1 ? "s" : ""} still open. `}
              {health.long_open.length > 0 && `${health.long_open.length} table${health.long_open.length > 1 ? "s" : ""} open over ${health.open_hours_threshold} hours.`}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setExpanded((v) => !v)} className="adm-btn-light">{expanded ? "Hide details" : "Show details"}</button>
      </div>

      {expanded && (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {health.mismatched.map((m) => (
            <div key={m.invoice_id} className="rounded-2xl border border-rose-200 bg-white p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-black text-stone-900">{m.table_number} · <span className="font-mono text-xs">{m.invoice_number}</span></div>
                  <div className="text-xs text-stone-500">Marked paid {formatIstDateTime(m.paid_at)} · {m.method.toUpperCase()} · edited {m.revisions_count}×</div>
                </div>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-black text-rose-800">{m.balance > 0 ? "Short" : "Over"} {inr(Math.abs(m.balance), 2)}</span>
              </div>
              <div className="mt-2 flex gap-4 text-xs">
                <span>Bill total <b className="tabular-nums">{inr(m.grand_total, 2)}</b></span>
                <span>Received <b className="tabular-nums">{inr(m.paid_amount, 2)}</b></span>
              </div>
            </div>
          ))}
          {health.paid_but_open.map((s) => (
            <div key={s.session_id} className="rounded-2xl border border-amber-200 bg-white p-4 text-sm">
              <div className="font-black text-stone-900">{s.table_number} · TS-{s.session_number}</div>
              <div className="text-xs text-stone-600">Bill is paid but the table was not closed. New QR orders will now start a fresh bill automatically.</div>
              {onOpenSession && <button type="button" onClick={() => onOpenSession(s.session_id)} className="mt-2 text-xs font-bold text-[#ff7a00] hover:underline">Open session →</button>}
            </div>
          ))}
          {health.long_open.map((s) => (
            <div key={s.session_id} className="rounded-2xl border border-amber-200 bg-white p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="font-black text-stone-900">{s.table_number} · TS-{s.session_number}</div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-900">Open {s.hours_open} h</span>
              </div>
              <div className="text-xs text-stone-600">Opened {formatIstDateTime(s.opened_at)} · {s.status.replace("_", " ")}. Settle or close it so the next guests get a new bill.</div>
              {onOpenSession && <button type="button" onClick={() => onOpenSession(s.session_id)} className="mt-2 text-xs font-bold text-[#ff7a00] hover:underline">Bill &amp; settle →</button>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
