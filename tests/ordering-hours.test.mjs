import { test } from "node:test";
import assert from "node:assert/strict";
import { isRestaurantOpen } from "../lib/ordering-hours.ts";

process.env.RESTAURANT_TIMEZONE = "Asia/Kolkata";
const settings = {
  opening_time: "10:30",
  closing_time: "23:45",
  closed_message: "The kitchen is closed. QR ordering opens tomorrow at 10:30 AM.",
};
const at = (time, overrides = {}) => isRestaurantOpen(
  { ...settings, ...overrides }, new Date(`2026-12-24T${time}:00+05:30`),
);

test("morning notice and hours use the actual schedule", () => {
  for (const time of ["00:00", "10:29"]) {
    assert.match(at(time).reason, /opens today at 10:30 AM/);
    assert.equal(at(time).hours, "10:30 AM - 11:45 PM");
  }
  assert.match(at("10:00", { opening_time: "11:15" }).reason, /today at 11:15 AM/);
});

test("opening is inclusive and closing is exclusive", () => {
  assert.equal(at("10:30").isOpen, true);
  assert.equal(at("23:44").isOpen, true);
  assert.equal(at("23:45").isOpen, false);
  assert.match(at("23:45").reason, /tomorrow at 10:30 AM/);
});

test("manual pauses override the schedule without promising a reopening", () => {
  const manual = { is_ordering_enabled: false };
  assert.equal(at("12:00", manual).isOpen, false);
  assert.doesNotMatch(at("12:00", manual).reason, /tomorrow/);
  assert.equal(at("12:00", { ...manual, closed_message: "Private event" }).reason, "Private event");
});

test("overnight kitchen hours cross midnight", () => {
  const overnight = { opening_time: "6:00 PM", closing_time: "02:00" };
  assert.equal(at("23:59", overnight).isOpen, true);
  assert.equal(at("00:00", overnight).isOpen, true);
  assert.match(at("02:00", overnight).reason, /today at 6:00 PM/);
});
