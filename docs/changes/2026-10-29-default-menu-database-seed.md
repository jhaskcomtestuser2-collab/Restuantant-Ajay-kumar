# Default menu database seed

## Summary
Added a complete starter menu for Z CAFE & RESTRO using mid-range Patna cafe pricing. The seed is idempotent and non-destructive: it adds missing categories/items and completes missing fields without deleting orders, invoices, or manager-created menu data.

## What changed
- `data/default-menu.mjs`: Defines 9 categories and a complete menu with descriptions, prices, dietary flags, images, preparation times, variants, add-ons, availability, and chef-special flags.
- `scripts/seed-menu.mjs`: Adds preview and apply modes, creates menu indexes, reuses matching existing categories, corrects the known empty `panner` category name, and preserves existing valid values.
- `scripts/setup-mongodb.mjs`: Documents variant/add-on fields in MongoDB validation and adds menu lookup/uniqueness indexes.
- `tests/default-menu.test.mjs`: Checks IDs, category references, required item data, and option pricing.
- `package.json`: Adds menu preview, apply, and focused test commands.

## Why this approach
The configured database already had business records and one misspelled empty category, so replacing collections would be unsafe. Stable IDs and upserts make repeated runs safe while local image paths avoid dependence on third-party image hosts.

## Alternatives considered
Importing a CSV was rejected because no official Z CAFE menu card was supplied. Destructive collection replacement was rejected because it could remove manager changes or break historical order references.

## Production and scale notes
The seed performs bounded reads of the small menu collections and writes one upsert per catalog entry. Unique ID indexes prevent duplicate records; the category/availability/order index supports the customer menu query. Existing orders, sessions, invoices, and payments are not read or changed by the seed.

## Risks and assumptions
Prices are editable starting prices based on comparable mid-range Patna menus, not a confirmed Z CAFE price card. Recipes, portions, item availability, and final selling prices must be reviewed by the restaurant before public launch. Several items intentionally share the existing representative food photos until item-specific photos are uploaded.

## Manual steps
Review the seeded catalog in Admin > Menu and replace representative images with actual dish photos. Adjust any prices or items that differ from the restaurant's final printed menu.

## How to test
1. Run `npm run test:menu`.
2. Run `npm run db:seed:menu` to preview changes.
3. Run `npm run db:seed:menu:apply` to apply them.
4. Open Admin > Menu and confirm all categories, item details, variants, add-ons, prices, and availability.
5. Scan a table QR and place a test order; confirm the server-calculated item total matches the selected variant and add-ons.
