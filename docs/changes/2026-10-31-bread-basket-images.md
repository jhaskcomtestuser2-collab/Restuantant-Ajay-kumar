# Bread Basket Images

## Summary

Generated, uploaded, and mapped unique images for 16 Bread Basket dishes.

## What changed

- `public/food/generated/`: 16 generated bread images.
- `scripts/update-bread-basket-images.mjs`: Validates all exact Bread Basket items before Cloudinary uploads and the MongoDB bulk update.

## Why this approach

Unique images distinguish breads, stuffed parathas, and kulchas while validation prevents mismatched records.

## Alternatives considered

Generic bread imagery was rejected because it would not clearly show dish variations.

## Production and scale notes

The script validates all records before writing, uses stable Cloudinary IDs, and bulk updates the database.

## Risks and assumptions

Exact item names must match MongoDB. Reruns overwrite the same Cloudinary assets.

## Manual steps

Run with `--apply` when credentials are configured.

## How to test

Run the script without `--apply`, then with `--apply`, and verify the Bread Basket menu.
