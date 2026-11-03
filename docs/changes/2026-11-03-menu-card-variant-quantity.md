# Menu card variant quantity

## Summary

Corrected the menu-card quantity display when customers choose multiple variants of one dish, such as Paneer Chilli Dry and Paneer Chilli Gravy.

## What changed

- `app/t/[token]/CustomerTableMenu.tsx`: aggregates the quantities of every cart line sharing the displayed menu item before rendering the card counter.

## Why this approach

The cart intentionally stores each variant separately for accurate kitchen instructions. The menu card represents the base dish, so it must show the summed count rather than the first matching variant’s count.

## Alternatives considered

Merging variant cart lines was rejected because Dry and Gravy must remain separate kitchen order lines.

## Production and scale notes

The count uses a small in-memory cart filter/reduction and performs no network request or database operation.

## Risks and assumptions

The display is an aggregate only; cart-line controls and submitted order payloads remain variant-specific.

## Manual steps

None.

## How to test

Add Paneer Chilli Dry and Paneer Chilli Gravy once each. Confirm the cart shows two rows and the base Paneer Chilli menu card shows quantity 2.
