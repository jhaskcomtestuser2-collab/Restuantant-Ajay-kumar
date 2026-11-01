# Optional customer checkout phone

## Summary

Customer QR checkout no longer requires a phone number. Guests can submit an order without one, while any entered number is still validated before submission.

## What changed

- `app/t/[token]/CustomerTableMenu.tsx` — removed the required browser constraint, made the checkout copy clear, and omit empty phone values from the order payload.
- `docs/changes/2026-11-01-optional-customer-checkout-phone.md` — documents this change.

## Why this approach

The order API and persistence layer already accept an absent phone number. Updating the client validation and payload resolves the checkout block without changing stored data or public API behavior.

## Alternatives considered

Changing the order schema or adding a placeholder phone number was rejected because both are unnecessary and a placeholder would pollute customer and loyalty records.

## Production and scale notes

No database migration or index change is required. Orders without a phone do not create or update customer profiles, so existing loyalty and phone-targeted coupon behavior remains intact.

## Risks and assumptions

Entered phone numbers continue to require at least 10 digits. Phone-targeted coupons still require the linked phone number, as enforced by the server.

## Manual steps

None.

## How to test

1. Open a customer table QR menu, add an item, leave Phone number blank, and place the order.
2. Enter fewer than 10 digits and confirm the validation message appears.
3. Enter a valid number and confirm it is retained for table tracking and rewards.
