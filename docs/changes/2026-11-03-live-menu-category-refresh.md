# Live menu category refresh

## Summary

Made the customer QR menu load current categories and dishes from the database on each page load, so newly added categories such as Thalis appear immediately.

## What changed

- `app/t/[token]/CustomerTableMenu.tsx`: requests the customer menu with `no-store`.
- `app/api/menu/route.ts`: returns the menu response with a `no-store` cache policy.

## Why this approach

The former short public cache could keep a new category out of the category sheet after an admin/import update. Menu metadata is small, and order availability needs freshness over a brief catalogue cache.

## Alternatives considered

Cache invalidation after every menu mutation was not selected because all existing menu write paths would need coordinated invalidation. Fetching fresh data avoids stale category lists reliably.

## Production and scale notes

The existing database query remains bounded to the active menu. Cloudinary image delivery remains independently optimized and lazy-loaded.

## Risks and assumptions

The first QR menu request after a page load performs a menu database read. No data migration is required.

## Manual steps

Refresh the customer QR menu once after deployment to replace any browser-cached older page state.

## How to test

Open a table QR URL and the category sheet. Confirm Thalis appears and contains all seven items.
