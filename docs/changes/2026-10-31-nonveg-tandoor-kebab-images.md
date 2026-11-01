# Non-Veg Tandoor Kebab Images

## Summary

Generated individual menu images for nine Non-Veg Tandoor Starter kebab dishes. Added a guarded script to upload these assets to Cloudinary and set the matching MongoDB `items.image_url` values.

## What changed

- `public/food/generated/`: Nine generated PNG menu images, one per listed kebab dish.
- `scripts/update-nonveg-tandoor-kebab-images.mjs`: Validates exact item names and category before uploading to Cloudinary and performing a bulk MongoDB update.

## Why this approach

Each dish receives a unique, optimized CDN URL while the database remains the source of truth for the menu. The script stops before writes if the expected category or all nine exact items are not present.

## Alternatives considered

Using one shared sizzler image was rejected because it does not distinguish the kebab variants. Manually editing nine records was rejected because a single validated bulk update is less error-prone.

## Production and scale notes

The script validates the whole target set before any upload or database write. Updates are bulked into one MongoDB operation after the Cloudinary uploads finish. Cloudinary public IDs are stable and overwrite safely on reruns.

## Risks and assumptions

This assumes the nine dish names and the `Non-Veg Tandoor Starters` category exactly match the database. Rerunning overwrites the same Cloudinary assets; the database update itself is idempotent.

## Manual steps

None when run with configured MongoDB and Cloudinary credentials.

## How to test

1. Run `node scripts/update-nonveg-tandoor-kebab-images.mjs` to verify matches without writing.
2. Run `node scripts/update-nonveg-tandoor-kebab-images.mjs --apply`.
3. Open the Non-Veg Tandoor Starters menu and verify all nine dishes have their own image.
