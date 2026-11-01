# Non-Veg Chinese Starter Images

## Summary

Replaced the shared placeholder image for six requested Non-Veg Chinese Starters with distinct generated menu photographs. The update script uploads the assets to Cloudinary and writes only the corresponding database `image_url` fields.

## What changed

- `public/food/generated/*.png` — six square food images, one for each requested dish.
- `scripts/update-nonveg-chinese-starter-images.mjs` — validates the category and exact six item names, uploads deterministic Cloudinary assets, updates the six records, and verifies the saved CDN URLs.

## Why this approach

Original assets avoid third-party image licensing uncertainty and give the menu a visually consistent style. The script refuses to proceed if any requested dish is missing, duplicated, or in an unexpected category.

## Alternatives considered

- Reusing external image links was rejected because links can expire and may not grant restaurant-use rights.
- Updating all items that use the placeholder was rejected because the request is limited to six products.

## Production and scale notes

The operation uses exact-name and category guards and MongoDB `bulkWrite`, so it performs a bounded six-record update. Cloudinary public IDs are deterministic with overwrite enabled, making asset uploads repeatable. No schema or migration is required.

## Risks and assumptions

The script assumes these six names are unique in `Non-Veg Chinese Starters`. It changes external Cloudinary assets and live database content, so it must be run only with the intended environment file.

## Manual steps

Run `node scripts/update-nonveg-chinese-starter-images.mjs` from the repository root with valid MongoDB and Cloudinary credentials in `.env.local` or `.env`.

## How to test

1. Run `node scripts/update-nonveg-chinese-starter-images.mjs` and confirm the output reports six verified URLs.
2. Open the customer menu or Admin Menu screen and confirm each requested dish has its own image.
