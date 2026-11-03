# Cart line controls and optional customer details

## Summary

Fixed customer cart controls so each selected variant, such as Paneer Chilli Dry and Paneer Chilli Gravy, can be changed or removed independently. Customer name and phone number are now independently optional.

## What changed

- `app/t/[token]/CustomerTableMenu.tsx`: assigns every cart line a client-side ID, targets that ID for the cart drawer’s plus, minus, and remove controls, and removes the name/phone pairing requirement.

## Why this approach

Variants share a base menu item ID, so using that ID to identify cart rows made controls ambiguous. A cart-line ID keeps selection identity separate from the menu item identity and makes the total update through existing React state calculations.

## Alternatives considered

Using the display index as the action target was rejected because a removal can shift indexes and affect the wrong row. Combining Dry and Gravy into one cart row was rejected because the kitchen must receive them separately.

## Production and scale notes

Cart changes remain client-local and run in O(n) over the small cart collection. The server still validates items, variants, prices, and availability when the order is submitted.

## Risks and assumptions

An entered phone number must still contain at least 10 digits; leaving either field blank is allowed. No database or API schema migration is required.

## Manual steps

None.

## How to test

1. Add the same dish with Dry and Gravy variants.
2. Use each row’s plus, minus, and Remove controls; confirm only that row and the total change immediately.
3. Submit an order with neither name nor phone, then with only name, then with only a valid phone number.
