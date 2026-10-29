import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_MENU_CATEGORIES, DEFAULT_MENU_ITEMS } from "../data/default-menu.mjs";

test("default menu has unique stable IDs and valid category references", () => {
  const categoryIds = new Set(DEFAULT_MENU_CATEGORIES.map((category) => category.id));
  const itemIds = new Set(DEFAULT_MENU_ITEMS.map((item) => item.id));
  assert.equal(categoryIds.size, DEFAULT_MENU_CATEGORIES.length);
  assert.equal(itemIds.size, DEFAULT_MENU_ITEMS.length);
  for (const item of DEFAULT_MENU_ITEMS) assert.ok(categoryIds.has(item.category_id), `${item.name} has an unknown category`);
});

test("every default item contains complete customer-facing data", () => {
  assert.equal(DEFAULT_MENU_CATEGORIES.length, 24);
  assert.equal(DEFAULT_MENU_ITEMS.length, 225);
  for (const item of DEFAULT_MENU_ITEMS) {
    assert.ok(item.name.trim(), "name is required");
    assert.ok(item.description.trim().length >= 20, `${item.name} needs a useful description`);
    assert.ok(Number.isFinite(item.price) && item.price >= 0, `${item.name} needs a valid price`);
    assert.ok(["fixed", "ask_team"].includes(item.price_status));
    if (item.price_status === "fixed") {
      assert.ok(item.price > 0, `${item.name} needs a positive fixed price`);
      assert.equal(item.is_available, true);
    } else {
      assert.equal(item.price, 0);
      assert.equal(item.price_label, "Ask our team");
      assert.equal(item.is_available, false);
    }
    assert.match(item.image_url, /^\/food\/.+\.jpg$/, `${item.name} needs a local food image`);
    assert.equal(typeof item.is_vegetarian, "boolean");
    assert.equal(typeof item.is_available, "boolean");
    assert.ok(Number.isInteger(item.display_order) && item.display_order > 0);
    assert.ok(Number.isInteger(item.prep_time_minutes) && item.prep_time_minutes > 0);
    assert.ok(Array.isArray(item.variants));
    assert.ok(Array.isArray(item.addons));
  }
});

test("official prices and special price options match the supplied menu", () => {
  const byName = (name) => DEFAULT_MENU_ITEMS.filter((item) => item.name === name);
  assert.equal(byName("Paneer Chilli")[0].price, 219);
  assert.deepEqual(byName("Paneer Chilli")[0].variants.map((variant) => variant.name), ["Dry", "Gravy"]);
  assert.equal(byName("Chicken Tandoori")[0].price, 499);
  assert.equal(byName("Chicken Biryani")[0].price, 239);
  assert.deepEqual(byName("Egg Kathi Roll")[0].variants.map((variant) => variant.price), [89, 99]);
  assert.equal(byName("Kheer")[0].price_status, "ask_team");
});

test("variant and add-on prices are complete and positive", () => {
  for (const item of DEFAULT_MENU_ITEMS) {
    for (const option of [...item.variants, ...item.addons]) {
      assert.ok(option.id.trim(), `${item.name} option needs an ID`);
      assert.ok(option.name.trim(), `${item.name} option needs a name`);
      assert.ok(Number.isFinite(option.price) && option.price > 0, `${item.name} option needs a positive price`);
    }
  }
});
