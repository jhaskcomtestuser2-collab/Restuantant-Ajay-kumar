# Signature Combo and Veg Main Images

## Summary

Generated individual menu images for 36 dishes in Signature Combos and Veg Main Course & Dal. Added a validated Cloudinary and MongoDB updater for their image URLs.

## What changed

- `public/food/generated/`: 36 generated PNG food images.
- `scripts/update-signature-combo-and-veg-main-images.mjs`: Validates both categories and every exact dish before upload and bulk database update.

## Why this approach

Unique images improve menu clarity, while stable Cloudinary public IDs and one bulk MongoDB write make the update repeatable.

## Alternatives considered

Using the generic sizzler image was rejected because it does not represent these varied combo and main-course dishes.

## Production and scale notes

All matches are validated before writes. The final database update is a single bulk operation; stable public IDs make reruns idempotent.

## Risks and assumptions

The script requires the exact provided dish and category names. Reruns overwrite the same Cloudinary assets.

## Manual steps

Run the script with `--apply` when Cloudinary and MongoDB credentials are configured.

## How to test

1. Run `node scripts/update-signature-combo-and-veg-main-images.mjs`.
2. Run `node scripts/update-signature-combo-and-veg-main-images.mjs --apply`.
3. Verify the two menu categories in the app.
