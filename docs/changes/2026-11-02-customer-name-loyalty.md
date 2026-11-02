# Customer name capture and order editing

## Summary

Added a customer-name field to the QR order cart and saved it with the mobile number used for loyalty. Customer directory entries now receive the entered name instead of appearing as Guest customer.

Added a manager-only editor to change quantities, remove extras, and add available menu items before order acceptance or bill generation.

Removed the payment QR block from the admin bill screen; staff still select Cash, UPI, or Card before recording payment.

## What changed

- `app/t/[token]/CustomerTableMenu.tsx`: captures, validates, and remembers customer names alongside phone numbers.
- `app/api/orders/route.ts`: passes the customer name into the order service.
- `lib/mongo-store.ts`: validates the name and stores it on sessions, orders, and customer profiles.
- `lib/types.ts`: adds customer-name fields to the relevant records.
- `app/admin/page.tsx`: adds the order editor to pending orders and active bills.
- `app/admin/page.tsx`: removes the in-bill UPI QR/standee presentation.
- `app/api/orders/[id]/route.ts` and `lib/mongo-store.ts`: validate item edits and recalculate totals from menu data.

## Why this approach

The name is captured at the same time as the loyalty phone number, then persisted server-side. Existing manually edited customer names are not overwritten by later orders.

Menu IDs and quantities are accepted from the admin UI, but prices and totals are recalculated on the server.

## Alternatives considered

Requiring staff to rename every profile was rejected because it leaves the directory with Guest customer records and adds checkout work for staff.

## Production and scale notes

This is an additive MongoDB document field, so no migration or backfill is required. Existing profiles remain compatible. Customer lookups continue to use the existing bounded 500-record result limit.

Order editing is limited to active sessions before bill generation, and the updated order is written in a single database update.

## Risks and assumptions

Names cannot be inferred for old Guest customer records; staff can continue using Edit name for those. A name and phone must be entered together to create a named loyalty profile.

Staff should coordinate any prepared-item changes with the kitchen before editing the final bill.

## Manual steps

None.

## How to test

Run `npm run lint` and `npm run build`. In the QR cart, enter a name and valid phone number, place and pay an order, then confirm the Customer directory shows the entered name.

In Admin, choose Edit items on a pending order or an active bill, then save the revised item list and verify the recalculated total before acceptance or bill generation.
