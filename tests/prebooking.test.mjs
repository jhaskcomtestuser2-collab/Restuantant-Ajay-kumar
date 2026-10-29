import test from "node:test";
import assert from "node:assert/strict";
import {
  PrebookingValidationError,
  validatePrebookingInput,
} from "../lib/prebooking.ts";

const now = new Date("2026-10-29T10:00:00.000Z");
const validInput = {
  customer_name: "Aditi Kumar",
  customer_phone: "98765 43210",
  customer_email: "ADITI@example.com",
  event_type: "birthday",
  event_at: "2026-10-30T10:01:00.000Z",
  guest_count: 20,
  menu_items: [{ menu_item_id: "paneer-tikka", quantity: 4 }],
};

test("validates and normalizes a complete pre-booking", () => {
  const result = validatePrebookingInput(validInput, now);
  assert.equal(result.customer_phone, "+919876543210");
  assert.equal(result.customer_email, "aditi@example.com");
  assert.equal(result.guest_count, 20);
  assert.deepEqual(result.menu_items, [{ menu_item_id: "paneer-tikka", quantity: 4 }]);
});

test("rejects an event less than 24 hours away", () => {
  assert.throws(
    () => validatePrebookingInput({ ...validInput, event_at: "2026-10-30T09:59:59.000Z" }, now),
    (error) => error instanceof PrebookingValidationError && /24 hours/.test(error.message),
  );
});

test("rejects an invalid guest count and missing menu", () => {
  assert.throws(
    () => validatePrebookingInput({ ...validInput, guest_count: 201 }, now),
    /between 2 and 200/,
  );
  assert.throws(
    () => validatePrebookingInput({ ...validInput, menu_items: [] }, now),
    /at least one menu item/,
  );
});

test("rejects duplicate menu items", () => {
  assert.throws(
    () => validatePrebookingInput({
      ...validInput,
      menu_items: [
        { menu_item_id: "paneer-tikka", quantity: 2 },
        { menu_item_id: "paneer-tikka", quantity: 1 },
      ],
    }, now),
    /only be selected once/,
  );
});
