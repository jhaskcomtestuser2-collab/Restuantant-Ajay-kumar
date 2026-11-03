import test from "node:test";
import assert from "node:assert/strict";
import { getDishImageUrl } from "../lib/dish-image.ts";

test("creates a compact automatic-format Cloudinary dish derivative", () => {
  assert.equal(
    getDishImageUrl("https://res.cloudinary.com/demo/image/upload/v1/dish.jpg", 288, 220),
    "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_fill,g_auto,w_288,h_220/v1/dish.jpg",
  );
});

test("keeps manager-provided non-Cloudinary image URLs intact", () => {
  assert.equal(getDishImageUrl("https://example.com/dish.jpg", 288, 220), "https://example.com/dish.jpg");
});
