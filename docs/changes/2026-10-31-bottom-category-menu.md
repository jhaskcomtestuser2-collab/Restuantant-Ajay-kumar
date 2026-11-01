# Bottom Category Menu

## Summary

Replaced the customer menu's top category carousel with a centered, Swiggy-style Categories button at the bottom of the screen. It opens a category picker sheet without affecting dietary filters or ordering.

## What changed

- `app/t/[token]/CustomerTableMenu.tsx`: Added the fixed category trigger and accessible category-picker sheet; removed the duplicate top category carousel.

## Why this approach

The bottom trigger keeps category navigation reachable while browsing long menus and stays above the existing order bar so the two actions never overlap.

## Alternatives considered

Keeping both the top carousel and bottom menu was rejected because the two controls perform the same action.

## Production and scale notes

The picker uses the already-loaded categories and items, with no additional API calls. It remains scrollable for large category sets.

## Risks and assumptions

Category selection continues to use the existing scroll and filter behavior. Visual browser verification is still required for final spacing on short mobile screens.

## Manual steps

None.

## How to test

1. Open a table menu on mobile.
2. Tap Categories and select a category.
3. Add an item and verify the Categories button moves above the order bar.
