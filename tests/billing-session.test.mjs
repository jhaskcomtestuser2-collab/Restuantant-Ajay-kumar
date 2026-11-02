import test from "node:test";
import assert from "node:assert/strict";
import { isBillableOrderStatus } from "../lib/billing-session.ts";

test("recognizes every order status that can be billed", () => {
  for (const status of ["placed", "accepted", "sent_to_kitchen", "preparing", "ready", "completed"]) {
    assert.equal(isBillableOrderStatus(status), true);
  }
});

test("does not treat rejected orders as billable", () => {
  assert.equal(isBillableOrderStatus("rejected"), false);
});
