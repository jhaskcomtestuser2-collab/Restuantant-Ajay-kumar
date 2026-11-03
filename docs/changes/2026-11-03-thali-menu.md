# Thali menu

## Summary

Added a Thalis menu category and seven requested vegetarian and non-vegetarian thali dishes, each with an individual generated menu photograph.

## What changed

- `scripts/upsert-thali-menu.mjs`: guarded, idempotent importer that creates the category when absent, uploads the seven images, and upserts the items.
- `public/food/generated/`: generated image assets for the seven thalis.
- `package.json`: adds `npm run db:upsert:thalis`.

## Why this approach

The importer validates local assets, preserves an existing category, uses stable Cloudinary public IDs, and verifies every saved database image URL after writing.

## Alternatives considered

Entering the dishes manually through the admin panel was rejected because it is slower and risks inconsistent descriptions, pricing, and image mapping.

## Production and scale notes

The script is idempotent: it creates missing records and updates matching Thali records without creating duplicates. Seven uploads and one bulk database write keep the operation bounded.

## Risks and assumptions

Egg is treated as non-vegetarian. Existing items with the same thali names in another category cause the script to stop rather than move data unexpectedly.

## Manual steps

None; the importer was run and verified against the configured environment.

## How to test

Run `node scripts/upsert-thali-menu.mjs` for the dry-run summary, then `npm run db:upsert:thalis`. Confirm the Thalis category and all seven images in the customer QR menu.
