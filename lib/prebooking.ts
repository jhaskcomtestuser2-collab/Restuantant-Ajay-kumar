import type { PrebookingEventType, PrebookingStatus } from "@/lib/types";

export const PREBOOKING_MIN_ADVANCE_MS = 24 * 60 * 60 * 1000;
export const PREBOOKING_MAX_ADVANCE_MS = 365 * 24 * 60 * 60 * 1000;
export const PREBOOKING_MAX_MENU_ITEMS = 20;

const eventTypes: readonly PrebookingEventType[] = ["birthday", "anniversary", "corporate", "family", "other"];
export const prebookingStatuses: readonly PrebookingStatus[] = ["pending", "confirmed", "declined", "cancelled", "completed"];

export type ValidatedPrebookingInput = {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  event_type: PrebookingEventType;
  event_at: string;
  guest_count: number;
  menu_items: { menu_item_id: string; quantity: number }[];
  menu_notes?: string;
  special_requests?: string;
};

export class PrebookingValidationError extends Error {
  readonly status: 400 | 409;

  constructor(message: string, status: 400 | 409 = 400) {
    super(message);
    this.name = "PrebookingValidationError";
    this.status = status;
  }
}

function requiredText(value: unknown, label: string, maxLength: number): string {
  const text = String(value ?? "").trim();
  if (!text) throw new PrebookingValidationError(`${label} is required.`);
  if (text.length > maxLength) throw new PrebookingValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return text;
}

function optionalText(value: unknown, maxLength: number): string | undefined {
  const text = String(value ?? "").trim();
  if (!text) return undefined;
  if (text.length > maxLength) throw new PrebookingValidationError(`Text must be ${maxLength} characters or fewer.`);
  return text;
}

export function normalizePrebookingPhone(value: unknown): string {
  const raw = String(value ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    throw new PrebookingValidationError("Enter a valid phone number.");
  }
  if (raw.startsWith("+")) return `+${digits}`;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

export function validatePrebookingInput(input: unknown, now = new Date()): ValidatedPrebookingInput {
  if (!input || typeof input !== "object") throw new PrebookingValidationError("Booking details are required.");
  const body = input as Record<string, unknown>;
  const customerName = requiredText(body.customer_name, "Name", 80);
  const customerPhone = normalizePrebookingPhone(body.customer_phone);
  const customerEmail = optionalText(body.customer_email, 120)?.toLowerCase();
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new PrebookingValidationError("Enter a valid email address.");
  }

  const eventType = String(body.event_type ?? "") as PrebookingEventType;
  if (!eventTypes.includes(eventType)) throw new PrebookingValidationError("Select a valid event type.");

  const eventAt = new Date(String(body.event_at ?? ""));
  if (Number.isNaN(eventAt.getTime())) throw new PrebookingValidationError("Select a valid event date and time.");
  const advanceMs = eventAt.getTime() - now.getTime();
  if (advanceMs < PREBOOKING_MIN_ADVANCE_MS) {
    throw new PrebookingValidationError("Events must be booked at least 24 hours in advance.");
  }
  if (advanceMs > PREBOOKING_MAX_ADVANCE_MS) {
    throw new PrebookingValidationError("Events can be booked up to 12 months in advance.");
  }

  const guestCount = Number(body.guest_count);
  if (!Number.isInteger(guestCount) || guestCount < 2 || guestCount > 200) {
    throw new PrebookingValidationError("Guest count must be between 2 and 200.");
  }

  if (!Array.isArray(body.menu_items) || body.menu_items.length === 0) {
    throw new PrebookingValidationError("Select at least one menu item.");
  }
  if (body.menu_items.length > PREBOOKING_MAX_MENU_ITEMS) {
    throw new PrebookingValidationError(`Select no more than ${PREBOOKING_MAX_MENU_ITEMS} different menu items.`);
  }
  const seenIds = new Set<string>();
  const menuItems = body.menu_items.map((value) => {
    if (!value || typeof value !== "object") throw new PrebookingValidationError("A selected menu item is invalid.");
    const item = value as Record<string, unknown>;
    const menuItemId = requiredText(item.menu_item_id, "Menu item", 100);
    const quantity = Number(item.quantity);
    if (seenIds.has(menuItemId)) throw new PrebookingValidationError("Each menu item can only be selected once.");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      throw new PrebookingValidationError("Menu item quantities must be between 1 and 50.");
    }
    seenIds.add(menuItemId);
    return { menu_item_id: menuItemId, quantity };
  });

  return {
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_email: customerEmail,
    event_type: eventType,
    event_at: eventAt.toISOString(),
    guest_count: guestCount,
    menu_items: menuItems,
    menu_notes: optionalText(body.menu_notes, 500),
    special_requests: optionalText(body.special_requests, 500),
  };
}
