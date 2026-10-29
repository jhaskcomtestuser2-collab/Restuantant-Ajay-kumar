# Official Z CAFE menu catalog

## Summary
Replaced the estimated starter catalog with a complete transcription of the supplied 12-page Z CAFE & RESTRO menu. All 225 listed dishes are stored; only the 150 dishes with confirmed prices are enabled for QR ordering.

## What changed
- `data/z-cafe-official-menu.txt`: Clean source transcription retaining category, page, item, and price information from the supplied menu.
- `data/default-menu.mjs`: Parses the source into 24 categories and 225 complete MongoDB menu documents.
- `scripts/seed-menu.mjs`: Reconciles the official catalog and reversibly archives the earlier estimated seed without changing orders or invoices.
- `scripts/setup-mongodb.mjs`: Adds validation fields for source page/name, price status/label, and dietary classification.
- `lib/types.ts`: Adds optional menu metadata fields used by the database catalog.
- `tests/default-menu.test.mjs`: Verifies exact counts, completeness, Ask-our-team handling, dietary data, variants, and representative source prices.

## Why this approach
The supplied menu is the source of truth. Items without a legible price are stored with `price_status: ask_team`, `price: 0`, and `is_available: false` so the system does not invent a selling price or allow a zero-value order.

## Alternatives considered
Guessing missing prices was rejected because it would not be accurate. Permanently deleting the earlier estimated seed was rejected in favor of reversible archival, even though no current order referenced those records.

## Production and scale notes
Stable IDs and unique indexes prevent duplicates. The customer query uses the existing category, availability, and display-order index. The catalog is small and bounded; no unbounded operational collection is loaded or changed. Existing orders, sessions, invoices, and payments remain untouched.

## Risks and assumptions
The source document lists 75 items as “Ask our team”; these remain unavailable until their real prices are entered by a manager. “Regular” and “Special” labels are used for the two prices printed for Egg Kathi Roll and Chicken Kathi Roll because the source does not name those two options. Existing representative food images are reused until item-specific photography is available.

## Manual steps
1. In Admin > Menu, confirm prices for the 75 “Ask our team” items and enable them when ready.
2. Confirm what the two printed prices mean for Egg Kathi Roll and Chicken Kathi Roll, then rename their variants if needed.
3. Replace representative category images with actual dish photos.

## How to test
1. Run `npm run test:menu`.
2. Run `npm run db:seed:menu` and confirm no unexpected updates.
3. Run `npm run db:seed:menu:apply`.
4. Verify MongoDB has 24 active official categories and 225 official items.
5. Scan a table QR and confirm only confirmed-price dishes can be ordered at the printed prices.
