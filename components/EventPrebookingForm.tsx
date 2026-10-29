"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { MenuCategory, MenuItem, Prebooking, PrebookingEventType } from "@/lib/types";

type MenuResponse = { categories?: MenuCategory[]; items?: MenuItem[]; error?: string };
type SelectedMenuItem = { menu_item_id: string; quantity: number };

function minimumEventDateTime() {
  const minimum = new Date(Date.now() + 24 * 60 * 60 * 1000 + 60_000);
  const offset = minimum.getTimezoneOffset() * 60_000;
  return new Date(minimum.getTime() - offset).toISOString().slice(0, 16);
}

const initialForm = {
  customer_name: "",
  customer_phone: "",
  customer_email: "",
  event_type: "birthday" as PrebookingEventType,
  event_at: "",
  guest_count: "10",
  menu_notes: "",
  special_requests: "",
};

type EventPrebookingFormProps = {
  onCancel?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
};

export default function EventPrebookingForm({ onCancel, onDirtyChange }: EventPrebookingFormProps) {
  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedMenuItem[]>([]);
  const [menuItemToAdd, setMenuItemToAdd] = useState("");
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Prebooking | null>(null);
  const minEventAt = useMemo(() => minimumEventDateTime(), []);
  const isDirty = useMemo(() => (
    selectedItems.length > 0 || Object.entries(form).some(([key, value]) => value !== initialForm[key as keyof typeof initialForm])
  ), [form, selectedItems.length]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError(null);
    try {
      const response = await fetch("/api/menu", { cache: "no-store" });
      const data = await response.json() as MenuResponse;
      if (!response.ok) throw new Error(data.error || "Could not load the menu.");
      setCategories(data.categories || []);
      setMenuItems((data.items || []).filter((item) => item.is_available));
    } catch (error) {
      setMenuError(error instanceof Error ? error.message : "Could not load the menu.");
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadMenu(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadMenu]);

  const itemById = useMemo(() => new Map(menuItems.map((item) => [item.id, item])), [menuItems]);
  const categoryById = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories]);
  const availableToAdd = menuItems.filter((item) => !selectedItems.some((selected) => selected.menu_item_id === item.id));

  function updateQuantity(menuItemId: string, nextQuantity: number) {
    setSelectedItems((current) => current.map((item) => (
      item.menu_item_id === menuItemId
        ? { ...item, quantity: Math.min(50, Math.max(1, nextQuantity)) }
        : item
    )));
  }

  function addMenuItem() {
    if (!menuItemToAdd || selectedItems.length >= 20) return;
    setSelectedItems((current) => [...current, { menu_item_id: menuItemToAdd, quantity: 1 }]);
    setMenuItemToAdd("");
    setSubmitError(null);
  }

  async function submitBooking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (selectedItems.length === 0) {
      setSubmitError("Select at least one menu item for your event.");
      return;
    }
    const eventDate = new Date(form.event_at);
    if (Number.isNaN(eventDate.getTime())) {
      setSubmitError("Select a valid event date and time.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/prebookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          event_at: eventDate.toISOString(),
          guest_count: Number(form.guest_count),
          menu_items: selectedItems,
        }),
      });
      const data = await response.json() as { prebooking?: Prebooking; error?: string };
      if (!response.ok || !data.prebooking) throw new Error(data.error || "Could not save the booking.");
      setConfirmedBooking(data.prebooking);
      setForm(initialForm);
      setSelectedItems([]);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not save the booking.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmedBooking) {
    return (
      <div className="rounded-[28px] border border-emerald-200 bg-white p-6 shadow-[0_20px_60px_rgba(65,39,18,.10)] sm:p-8" role="status">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700" aria-hidden="true">✓</span>
        <h3 className="mt-5 text-2xl font-black text-stone-900">Booking request received</h3>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Your {confirmedBooking.event_type} event for <strong>{confirmedBooking.guest_count} guests</strong> is pending confirmation from our team.
        </p>
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
          Reference: {confirmedBooking.id.slice(0, 8).toUpperCase()}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {onCancel && <button type="button" onClick={onCancel} className="min-h-11 rounded-full border border-stone-300 px-5 text-sm font-black text-stone-800 hover:border-[#ff7a00] hover:text-[#b65300]">Close</button>}
          <button type="button" onClick={() => setConfirmedBooking(null)} className="min-h-11 rounded-full bg-[#ff7a00] px-5 text-sm font-black text-white hover:bg-[#e66e00]">Make another booking</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submitBooking} className="rounded-[28px] border border-orange-100 bg-white p-5 shadow-[0_20px_60px_rgba(65,39,18,.10)] sm:p-7" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-bold text-stone-800">
          Your name <span className="text-[#d86400]">*</span>
          <input
            required
            maxLength={80}
            autoComplete="name"
            value={form.customer_name}
            onChange={(event) => setForm({ ...form, customer_name: event.target.value })}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
          />
        </label>
        <label className="text-sm font-bold text-stone-800">
          Phone number <span className="text-[#d86400]">*</span>
          <input
            required
            maxLength={20}
            inputMode="tel"
            autoComplete="tel"
            value={form.customer_phone}
            onChange={(event) => setForm({ ...form, customer_phone: event.target.value })}
            placeholder="10-digit mobile number"
            className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
          />
        </label>
        <label className="text-sm font-bold text-stone-800">
          Email <span className="font-medium text-stone-400">(optional)</span>
          <input
            type="email"
            maxLength={120}
            autoComplete="email"
            value={form.customer_email}
            onChange={(event) => setForm({ ...form, customer_email: event.target.value })}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
          />
        </label>
        <label className="text-sm font-bold text-stone-800">
          Event type <span className="text-[#d86400]">*</span>
          <select
            value={form.event_type}
            onChange={(event) => setForm({ ...form, event_type: event.target.value as PrebookingEventType })}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
          >
            <option value="birthday">Birthday</option>
            <option value="anniversary">Anniversary</option>
            <option value="corporate">Corporate event</option>
            <option value="family">Family gathering</option>
            <option value="other">Other event</option>
          </select>
        </label>
        <label className="text-sm font-bold text-stone-800">
          Event date &amp; time <span className="text-[#d86400]">*</span>
          <input
            required
            type="datetime-local"
            min={minEventAt}
            value={form.event_at}
            onChange={(event) => setForm({ ...form, event_at: event.target.value })}
            aria-describedby="event-advance-note"
            className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
          />
          <span id="event-advance-note" className="mt-1 block text-xs font-medium text-stone-500">At least 24 hours in advance.</span>
        </label>
        <label className="text-sm font-bold text-stone-800">
          Number of guests <span className="text-[#d86400]">*</span>
          <input
            required
            type="number"
            min={2}
            max={200}
            inputMode="numeric"
            value={form.guest_count}
            onChange={(event) => setForm({ ...form, guest_count: event.target.value })}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none transition focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
          />
        </label>
      </div>

      <fieldset className="mt-6 rounded-2xl border border-orange-100 bg-[#fffaf5] p-4">
        <legend className="px-1 text-sm font-black text-stone-900">Menu preferences <span className="text-[#d86400]">*</span></legend>
        <p className="mb-3 text-xs leading-5 text-stone-500">Choose dishes and estimated quantities. Our team will confirm availability and final pricing.</p>
        {menuLoading ? (
          <div className="h-11 animate-pulse rounded-xl bg-orange-100" aria-label="Loading menu" />
        ) : menuError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <span>{menuError}</span>
            <button type="button" onClick={() => void loadMenu()} className="min-h-11 rounded-lg border border-rose-300 px-4 font-bold">Retry</button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={menuItemToAdd}
              onChange={(event) => setMenuItemToAdd(event.target.value)}
              aria-label="Choose a menu item"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3.5 text-sm outline-none focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100"
            >
              <option value="">Select a dish</option>
              {availableToAdd.map((item) => (
                <option key={item.id} value={item.id}>
                  {categoryById.get(item.category_id) ? `${categoryById.get(item.category_id)} — ` : ""}{item.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addMenuItem}
              disabled={!menuItemToAdd || selectedItems.length >= 20}
              className="min-h-11 rounded-xl bg-stone-900 px-5 text-sm font-black text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add dish
            </button>
          </div>
        )}

        {selectedItems.length > 0 && (
          <ul className="mt-4 space-y-2" aria-label="Selected menu items">
            {selectedItems.map((selected) => {
              const menuItem = itemById.get(selected.menu_item_id);
              return (
                <li key={selected.menu_item_id} className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-stone-900">{menuItem?.name || "Menu item"}</p>
                    {menuItem && <p className="text-xs font-semibold text-stone-500">₹{menuItem.price} each</p>}
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span className="mr-1 text-xs font-bold text-stone-500">Qty</span>
                    <button type="button" aria-label={`Decrease ${menuItem?.name || "item"} quantity`} onClick={() => updateQuantity(selected.menu_item_id, selected.quantity - 1)} className="h-11 w-11 rounded-lg border border-stone-300 text-lg font-black">−</button>
                    <span className="w-8 text-center text-sm font-black">{selected.quantity}</span>
                    <button type="button" aria-label={`Increase ${menuItem?.name || "item"} quantity`} onClick={() => updateQuantity(selected.menu_item_id, selected.quantity + 1)} className="h-11 w-11 rounded-lg border border-stone-300 text-lg font-black">+</button>
                    <button type="button" onClick={() => setSelectedItems((current) => current.filter((item) => item.menu_item_id !== selected.menu_item_id))} className="ml-1 min-h-11 rounded-lg px-3 text-xs font-black text-rose-700 hover:bg-rose-50">Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-bold text-stone-800">
          Menu notes <span className="font-medium text-stone-400">(optional)</span>
          <textarea maxLength={500} rows={3} value={form.menu_notes} onChange={(event) => setForm({ ...form, menu_notes: event.target.value })} placeholder="Spice level, dietary needs, serving preference…" className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-sm outline-none focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100" />
        </label>
        <label className="text-sm font-bold text-stone-800">
          Event requests <span className="font-medium text-stone-400">(optional)</span>
          <textarea maxLength={500} rows={3} value={form.special_requests} onChange={(event) => setForm({ ...form, special_requests: event.target.value })} placeholder="Cake, decoration, seating or accessibility needs…" className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-sm outline-none focus:border-[#ff7a00] focus:ring-2 focus:ring-orange-100" />
        </label>
      </div>

      {submitError && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800" role="alert">{submitError}</p>}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && <button type="button" onClick={onCancel} className="min-h-12 rounded-full border border-stone-300 px-6 text-sm font-black text-stone-700 hover:border-[#ff7a00] hover:text-[#b65300]">Cancel</button>}
        <button
          type="submit"
          disabled={submitting || menuLoading || Boolean(menuError)}
          className="min-h-12 rounded-full bg-[#ff7a00] px-6 text-sm font-black text-white shadow-[0_12px_30px_rgba(255,122,0,.25)] transition hover:bg-[#e66e00] disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-56"
        >
          {submitting ? "Sending booking request…" : "Request event booking"}
        </button>
      </div>
    </form>
  );
}
