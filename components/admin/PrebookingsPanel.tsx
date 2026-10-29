"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Prebooking, PrebookingStatus } from "@/lib/types";

const statusStyles: Record<PrebookingStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  confirmed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  declined: "border-rose-200 bg-rose-50 text-rose-800",
  cancelled: "border-stone-200 bg-stone-100 text-stone-700",
  completed: "border-sky-200 bg-sky-50 text-sky-800",
};

type FilterStatus = "all" | PrebookingStatus;

export default function PrebookingsPanel() {
  const [prebookings, setPrebookings] = useState<Prebooking[]>([]);
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
                </div>
                <span className="rounded-xl bg-orange-50 px-3 py-2 text-sm font-black text-[#b65300]">{booking.guest_count} guests</span>
              </div>

              <div className="space-y-5 p-5">
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-[10px] font-black uppercase tracking-wider text-stone-400">Guest</dt><dd className="mt-1 font-bold text-stone-900">{booking.customer_name}</dd></div>
                  <div><dt className="text-[10px] font-black uppercase tracking-wider text-stone-400">Contact</dt><dd className="mt-1 break-words font-bold text-stone-900"><a className="hover:text-[#ff7a00]" href={`tel:${booking.customer_phone}`}>{booking.customer_phone}</a>{booking.customer_email && <><br /><a className="text-xs text-stone-500 hover:text-[#ff7a00]" href={`mailto:${booking.customer_email}`}>{booking.customer_email}</a></>}</dd></div>
                </dl>

                <div>
                  <h4 className="text-[10px] font-black uppercase tracking-wider text-stone-400">Requested menu</h4>
                  <ul className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50 px-3">
                    {booking.menu_items.map((item) => (
                      <li key={item.menu_item_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="font-bold text-stone-800">{item.name}</span>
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
