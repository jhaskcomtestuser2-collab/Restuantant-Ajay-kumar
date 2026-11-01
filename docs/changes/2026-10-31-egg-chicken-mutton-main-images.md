# Egg, Chicken and Mutton Main Course Images

## Summary

Generated distinct menu images for 33 Egg, Chicken & Mutton Main Course dishes and added a guarded Cloudinary/MongoDB updater.

## What changed

- `public/food/generated/`: 33 generated PNG images.
- `scripts/update-egg-chicken-mutton-main-images.mjs`: Validates the category and all exact dishes before uploads and the bulk update.

## Why this approach

Unique images represent each main-course dish accurately while a validated bulk write avoids incomplete or mismatched updates.

## Alternatives considered

Reusing generic chicken and curry images was rejected because it would not distinguish the listed dishes.

## Production and scale notes

The script validates all 33 records before writes, uploads to stable Cloudinary public IDs, and writes image URLs in one bulk MongoDB operation.

## Risks and assumptions

Exact dish and category names must match the database. Reruns overwrite the same CDN assets.

## Manual steps

Run with `--apply` when credentials are configured.

## How to test

1. Run `node scripts/update-egg-chicken-mutton-main-images.mjs`.
2. Run `node scripts/update-egg-chicken-mutton-main-images.mjs --apply`.
3. Check the category in the menu.
