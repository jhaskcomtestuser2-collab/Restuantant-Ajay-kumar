# Pre-booking partial payments and refunds

## Summary

Added a pre-booking payment ledger so staff can collect an advance, collect remaining payments later, and record refunds without mixing event payments with table-session payments.

## What changed

- `lib/types.ts`: adds pre-booking payment records.
- `lib/mongo-store.ts`: validates payment/refund amounts and stores immutable payment entries on the booking.
- `app/api/prebookings/[id]/route.ts`: adds the manager-only payment endpoint.
- `components/admin/PrebookingsPanel.tsx`: shows bill, received amount, balance, payment history, and collection controls.

## Why this approach

Payments are embedded in the pre-booking because they belong to one event and may be partial. A refund is a separate ledger entry, preserving the audit trail.

## Alternatives considered

Reusing table-session payment records was rejected because an event can accept money before a table session exists and must not impact customer loyalty visits.

## Production and scale notes

The API validates every amount server-side: payments cannot exceed the outstanding balance, refunds cannot exceed collected funds, and cancelled bookings cannot collect money. This is additive and needs no migration.

## Risks and assumptions

This records staff-confirmed offline Cash/UPI/Card collections; it does not verify bank/UPI gateway transactions. Menu editing and event-day extras remain separate from the payment ledger.

## Manual steps

None.

## How to test

Run `npx eslint components/admin/PrebookingsPanel.tsx app/api/prebookings/[id]/route.ts lib/mongo-store.ts` and `npx tsc --noEmit`. In Admin → Pre-bookings, record a partial payment, record another payment, and then test a refund that is less than or equal to the received amount.
