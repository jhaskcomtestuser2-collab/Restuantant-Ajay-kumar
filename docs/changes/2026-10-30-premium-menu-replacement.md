# Premium menu replacement

## Summary
Replaced the customer-visible catalog definition with the prices and section structure from the supplied Z CAFE Patna Premium Menu 2026 PDF. A new database command deletes all existing category and item records, then publishes the complete new catalog.

## What changed
- `data/default-menu.mjs`: Uses the 12 sections printed in the PDF and preserves exact two-price options without inventing labels.
- `data/z-cafe-official-menu.txt`: Corrects item names to match the PDF.
- `scripts/replace-premium-menu.mjs`: Previews or applies the catalog replacement safely.
- `package.json`: Adds commands for the preview and apply workflows.
- `tests/default-menu.test.mjs`: Checks the new category count and PDF prices.

## Why this approach
The user explicitly requested a full catalog replacement. The command deletes only the menu `categories` and `items` collections, then inserts the PDF catalog; it does not modify orders, payments, invoices, sessions, tables, customers, or settings.

## Alternatives considered
Archiving older records was rejected because the requested outcome is that no old menu records remain in the database.

## Production and scale notes
The catalog is bounded. Unique ID and menu-query indexes prevent duplicates and support the category, availability, and display-order lookup. Existing orders, payments, invoices, and sessions are not changed, though their historical item IDs may no longer resolve to menu documents.

## Risks and assumptions
The two values printed for Egg Kathi Roll and Chicken Kathi Roll have no labels in the PDF, so they appear as Option 1 and Option 2. Representative category images remain unchanged. Removing menu records can make historical order item references unavailable for lookups.

## Manual steps
Run the preview command, then the apply command after reviewing its counts.

## How to test
1. Run `npm run test:menu`.
2. Run `npm run db:replace:premium-menu`.
3. Run `npm run db:replace:premium-menu:apply`.
4. Check Admin > Menu and a customer QR menu.
