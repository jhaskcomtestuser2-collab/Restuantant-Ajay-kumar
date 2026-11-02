"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PaymentMethod, Prebooking, PrebookingStatus } from "@/lib/types";

const statusStyles: Record<PrebookingStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  confirmed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  declined: "border-rose-200 bg-rose-50 text-rose-800",
  cancelled: "border-stone-200 bg-stone-100 text-stone-700",
  completed: "border-sky-200 bg-sky-50 text-sky-800",
};

type FilterStatus = "all" | PrebookingStatus;

function escapePrintHtml(value: string | number | undefined) {
  return String(value ?? "—").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] || character);
}

export default function PrebookingsPanel() {
  const [prebookings, setPrebookings] = useState<Prebooking[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [paymentDrafts, setPaymentDrafts] = useState<Record<string, { amount: string; method: PaymentMethod; kind: "payment" | "refund" }>>({});

  const loadPrebookings = useCallback(async (before?: string) => {
    setError(null);
    if (!before) setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (filter !== "all") params.set("status", filter);
      if (before) params.set("before", before);
      const response = await fetch(`/api/prebookings?${params}`, { cache: "no-store" });
      const data = await response.json() as { prebookings?: Prebooking[]; next_cursor?: string | null; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not load pre-bookings.");
      setPrebookings((current) => before ? [...current, ...(data.prebookings || [])] : data.prebookings || []);
      setNextCursor(data.next_cursor || null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load pre-bookings.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadPrebookings(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadPrebookings]);

  const pendingCount = useMemo(() => prebookings.filter((booking) => booking.status === "pending").length, [prebookings]);

  async function updateStatus(booking: Prebooking, status: PrebookingStatus) {
    if ((status === "declined" || status === "cancelled") && !window.confirm(`Mark this ${booking.event_type} booking as ${status}?`)) return;
    setUpdatingId(booking.id);
    setError(null);
    setSuccessMessage(null);
    try {
      const response = await fetch(`/api/prebookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json() as { prebooking?: Prebooking; error?: string };
      if (!response.ok || !data.prebooking) throw new Error(data.error || "Could not update the pre-booking.");
      setPrebookings((current) => current.map((item) => item.id === booking.id ? data.prebooking! : item));
      setSuccessMessage(`Booking marked as ${status}.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update the pre-booking.");
    } finally {
      setUpdatingId(null);
    }
  }

  function printMenu(booking: Prebooking) {
    const printFrame = document.createElement("iframe");
    printFrame.setAttribute("aria-hidden", "true");
    printFrame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(printFrame);
    const printWindow = printFrame.contentWindow;
    if (!printWindow) {
      printFrame.remove();
      setError("Could not prepare the print document. Please try again.");
      return;
    }
    const eventDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short" }).format(new Date(booking.event_at));
    const totalItems = booking.menu_items.reduce((sum, item) => sum + item.quantity, 0);
    const menuRows = booking.menu_items.map((item, index) => `<tr><td class="number">${index + 1}</td><td>${escapePrintHtml(item.name)}</td><td class="quantity">${item.quantity}</td></tr>`).join("");
    printWindow.document.write(`<!doctype html><html><head><title>Event menu — ${escapePrintHtml(booking.customer_name)}</title><style>
      @page { size: A4; margin: 14mm; } * { box-sizing: border-box; } body { color:#292524; font-family:Arial,sans-serif; margin:0; } .sheet { border:1px solid #e7e5e4; padding:28px; } .brand { color:#c2410c; font-size:12px; font-weight:800; letter-spacing:2px; text-transform:uppercase; } h1 { color:#1c1917; font-family:Georgia,serif; font-size:30px; margin:8px 0 4px; } .subtitle { color:#78716c; font-size:13px; margin:0 0 22px; } .details { background:#fff7ed; border:1px solid #fed7aa; display:grid; gap:12px; grid-template-columns:repeat(2,1fr); padding:16px; } .label { color:#9a3412; display:block; font-size:10px; font-weight:800; letter-spacing:1px; text-transform:uppercase; } .value { display:block; font-size:14px; font-weight:700; margin-top:4px; } h2 { border-bottom:2px solid #f97316; color:#1c1917; font-size:14px; letter-spacing:1px; margin:26px 0 0; padding-bottom:8px; text-transform:uppercase; } table { border-collapse:collapse; margin-top:10px; width:100%; } th { background:#292524; color:white; font-size:11px; padding:10px; text-align:left; text-transform:uppercase; } td { border-bottom:1px solid #e7e5e4; font-size:14px; padding:12px 10px; } .number,.quantity { text-align:center; width:70px; } .total { background:#f5f5f4; font-size:13px; font-weight:700; margin-top:12px; padding:12px; text-align:right; } .notes { background:#fafaf9; border-left:3px solid #f97316; font-size:13px; line-height:1.5; margin-top:16px; padding:12px; white-space:pre-wrap; } footer { border-top:1px solid #e7e5e4; color:#78716c; font-size:10px; margin-top:28px; padding-top:10px; text-align:center; } @media print { .sheet { border:0; padding:0; } }
    </style></head><body><main class="sheet"><div class="brand">Z Cafe &amp; Restro · Event Desk</div><h1>Pre-booked Menu</h1><p class="subtitle">Prepared for a special dining experience</p><section class="details"><div><span class="label">Reference</span><span class="value">EVT-${escapePrintHtml(booking.id.slice(0, 8).toUpperCase())}</span></div><div><span class="label">Guest</span><span class="value">${escapePrintHtml(booking.customer_name)}</span></div><div><span class="label">Event</span><span class="value">${escapePrintHtml(booking.event_type)} · ${escapePrintHtml(eventDate)}</span></div><div><span class="label">Guests</span><span class="value">${booking.guest_count} people</span></div><div><span class="label">Contact</span><span class="value">${escapePrintHtml(booking.customer_phone)}</span></div></section><h2>Selected menu</h2><table><thead><tr><th class="number">#</th><th>Dish</th><th class="quantity">Qty</th></tr></thead><tbody>${menuRows}</tbody></table><div class="total">${totalItems} item portions requested</div>${booking.menu_notes ? `<div class="notes"><span class="label">Menu notes</span>${escapePrintHtml(booking.menu_notes)}</div>` : ""}${booking.special_requests ? `<div class="notes"><span class="label">Special requests</span>${escapePrintHtml(booking.special_requests)}</div>` : ""}<footer>Pre-booking reference: EVT-${escapePrintHtml(booking.id.slice(0, 8).toUpperCase())} · Printed ${escapePrintHtml(new Date().toLocaleString("en-IN"))}</footer></main></body></html>`);
    printWindow.document.close();
    window.setTimeout(() => { printWindow.focus(); printWindow.print(); window.setTimeout(() => printFrame.remove(), 1_000); }, 250);
  }

  async function recordPayment(booking: Prebooking) {
    const draft = paymentDrafts[booking.id] || { amount: "", method: "cash" as PaymentMethod, kind: "payment" as const };
    setUpdatingId(booking.id); setError(null);
    try {
      const response = await fetch(`/api/prebookings/${booking.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "payment", ...draft }) });
      const data = await response.json() as { prebooking?: Prebooking; error?: string };
      if (!response.ok || !data.prebooking) throw new Error(data.error || "Could not record payment.");
      setPrebookings((current) => current.map((item) => item.id === booking.id ? data.prebooking! : item));
      setPaymentDrafts((current) => ({ ...current, [booking.id]: { amount: "", method: draft.method, kind: "payment" } }));
      setSuccessMessage(draft.kind === "refund" ? "Refund recorded." : "Payment recorded.");
    } catch (paymentError) { setError(paymentError instanceof Error ? paymentError.message : "Could not record payment."); }
    finally { setUpdatingId(null); }
  }

  return (
    <div className="space-y-6 pt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[.2em] text-[#ff7a00]">Party &amp; Event Desk</p>
          <h2 className="mt-1 text-2xl font-black text-stone-900">Event pre-bookings</h2>
          <p className="mt-1 text-sm text-stone-500">Review guests, event time, selected dishes, and special requests.</p>
        </div>
        {pendingCount > 0 && <span className="w-fit rounded-full bg-amber-100 px-3 py-1.5 text-xs font-black text-amber-800">{pendingCount} pending</span>}
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Filter pre-bookings by status">
        {(["all", "pending", "confirmed", "completed", "declined", "cancelled"] as FilterStatus[]).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            aria-pressed={filter === status}
            className={`min-h-11 rounded-full border px-4 text-xs font-black capitalize transition ${filter === status ? "border-[#ff7a00] bg-[#ff7a00] text-white" : "border-stone-200 bg-white text-stone-600 hover:border-orange-300"}`}
          >
            {status}
          </button>
        ))}
      </div>

      {successMessage && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800" role="status">{successMessage}</p>}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void loadPrebookings()} className="min-h-11 rounded-lg border border-rose-300 px-4">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-label="Loading pre-bookings">
          {[0, 1].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl bg-stone-100" />)}
        </div>
      ) : prebookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-lg font-black text-stone-800">No {filter === "all" ? "" : `${filter} `}pre-bookings</p>
          <p className="mt-1 text-sm text-stone-500">New homepage event requests will appear here.</p>
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {prebookings.map((booking) => (
            <article key={booking.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-black capitalize text-stone-900">{booking.event_type} event</h3>
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${statusStyles[booking.status]}`}>{booking.status}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-stone-600">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(booking.event_at))}</p>
                  <p className="mt-2 inline-flex rounded-lg bg-stone-100 px-2 py-1 font-mono text-[11px] font-bold text-stone-600">Ref: EVT-{booking.id.slice(0, 8).toUpperCase()}</p>
                </div>

                {(() => { const subtotal = booking.menu_items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0); const paid = (booking.payments || []).reduce((sum, payment) => sum + (payment.kind === "refund" ? -payment.amount : payment.amount), 0); const draft = paymentDrafts[booking.id] || { amount: "", method: "cash" as PaymentMethod, kind: "payment" as const }; return <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3"><div className="flex justify-between text-sm font-bold text-stone-800"><span>Booking bill</span><span>₹{subtotal.toFixed(2)}</span></div><div className="mt-1 flex justify-between text-xs text-emerald-800"><span>Received</span><span>₹{paid.toFixed(2)}</span></div><div className="mt-1 flex justify-between text-sm font-black text-stone-900"><span>Balance</span><span>₹{Math.max(0, subtotal - paid).toFixed(2)}</span></div>{(booking.payments || []).length > 0 && <p className="mt-2 text-[11px] text-stone-600">{booking.payments!.map((payment) => `${payment.kind === "refund" ? "Refund" : "Paid"} ₹${payment.amount} (${payment.method.toUpperCase()})`).join(" · ")}</p>}<div className="mt-3 grid grid-cols-3 gap-2"><input aria-label="Payment amount" value={draft.amount} onChange={(event) => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...draft, amount: event.target.value } }))} type="number" min="0.01" step="0.01" placeholder="Amount" className="min-h-11 rounded-lg border border-stone-300 px-2 text-sm"/><select aria-label="Payment method" value={draft.method} onChange={(event) => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...draft, method: event.target.value as PaymentMethod } }))} className="min-h-11 rounded-lg border border-stone-300 px-2 text-sm"><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option></select><button type="button" disabled={updatingId === booking.id || !draft.amount} onClick={() => void recordPayment(booking)} className="min-h-11 rounded-lg bg-emerald-600 px-2 text-xs font-black text-white disabled:opacity-50">Record payment</button></div><button type="button" disabled={updatingId === booking.id || paid <= 0} onClick={() => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...draft, kind: "refund" } }))} className="mt-2 text-xs font-bold text-rose-700 underline">Refund a payment</button>{draft.kind === "refund" && <p className="mt-1 text-[11px] font-bold text-rose-700">Refund mode: submit the refund amount above.</p>}</div>; })()}
                <span className="rounded-xl bg-orange-50 px-3 py-2 text-sm font-black text-[#b65300]">{booking.guest_count} guests</span>
              </div>

              <div className="space-y-5 p-5">
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-[10px] font-black uppercase tracking-wider text-stone-400">Guest</dt><dd className="mt-1 font-bold text-stone-900">{booking.customer_name}</dd></div>
                  <div><dt className="text-[10px] font-black uppercase tracking-wider text-stone-400">Contact</dt><dd className="mt-1 break-words font-bold text-stone-900"><a className="hover:text-[#ff7a00]" href={`tel:${booking.customer_phone}`}>{booking.customer_phone}</a>{booking.customer_email && <><br /><a className="text-xs text-stone-500 hover:text-[#ff7a00]" href={`mailto:${booking.customer_email}`}>{booking.customer_email}</a></>}</dd></div>
                </dl>

                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-wider text-stone-400">Requested menu</h4>
                  <ul className="mt-2 max-h-64 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50 px-3 overscroll-contain">
                    {booking.menu_items.map((item) => (
                      <li key={item.menu_item_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="min-w-0 break-words font-bold text-stone-800">{item.name}</span>
                        <span className="shrink-0 font-black text-[#b65300]">× {item.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {(booking.menu_notes || booking.special_requests) && (
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    {booking.menu_notes && <div className="rounded-xl bg-amber-50 p-3"><dt className="text-[10px] font-black uppercase tracking-wider text-amber-700">Menu notes</dt><dd className="mt-1 whitespace-pre-wrap text-stone-700">{booking.menu_notes}</dd></div>}
                    {booking.special_requests && <div className="rounded-xl bg-sky-50 p-3"><dt className="text-[10px] font-black uppercase tracking-wider text-sky-700">Event requests</dt><dd className="mt-1 whitespace-pre-wrap text-stone-700">{booking.special_requests}</dd></div>}
                  </dl>
                )}

                <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 pt-4">
                  <button type="button" onClick={() => printMenu(booking)} className="min-h-11 rounded-xl border border-orange-200 px-4 text-xs font-black text-[#b65300] hover:bg-orange-50">Print menu</button>
                  {booking.status === "pending" && <>
                    <button type="button" disabled={updatingId === booking.id} onClick={() => void updateStatus(booking, "declined")} className="min-h-11 rounded-xl border border-rose-200 px-4 text-xs font-black text-rose-700 hover:bg-rose-50 disabled:opacity-50">Decline</button>
                    <button type="button" disabled={updatingId === booking.id} onClick={() => void updateStatus(booking, "confirmed")} className="min-h-11 rounded-xl bg-emerald-600 px-4 text-xs font-black text-white hover:bg-emerald-700 disabled:opacity-50">Confirm booking</button>
                  </>}
                  {booking.status === "confirmed" && <>
                    <button type="button" disabled={updatingId === booking.id} onClick={() => void updateStatus(booking, "cancelled")} className="min-h-11 rounded-xl border border-rose-200 px-4 text-xs font-black text-rose-700 hover:bg-rose-50 disabled:opacity-50">Cancel booking</button>
                    <button type="button" disabled={updatingId === booking.id} onClick={() => void updateStatus(booking, "completed")} className="min-h-11 rounded-xl bg-sky-600 px-4 text-xs font-black text-white hover:bg-sky-700 disabled:opacity-50">Mark completed</button>
                  </>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {nextCursor && !loading && (
        <div className="text-center">
          <button type="button" onClick={() => void loadPrebookings(nextCursor)} className="min-h-11 rounded-full border border-stone-300 bg-white px-5 text-sm font-black text-stone-700 hover:border-[#ff7a00] hover:text-[#b65300]">Load older bookings</button>
        </div>
      )}
    </div>
  );
}
