# Unbillable dining sessions

## Summary

Empty sessions and sessions containing only rejected orders can no longer enter payment processing. Staff can close those sessions without a payment and release the table.

## What changed

- `lib/billing-session.ts`: centralizes which order statuses are billable.
- `lib/mongo-store.ts`: reports only billable session totals, returns a clear billing error, and safely closes unbillable active sessions.
- `app/api/billing/route.ts`: adds the manager-only `close_unbillable` billing action.
- `app/admin/page.tsx`: waits for session data, explains an empty/rejected-only session, and shows one close-without-payment action instead of payment controls.
- `tests/billing-session.test.mjs`: verifies billable and rejected status classification.

## Why this approach

The database remains the authority: the new close action checks again for billable orders before releasing a table. The admin screen uses the same status definition so the displayed count and settlement behavior agree.

## Alternatives considered

Automatically closing an empty session when the modal opens was rejected because staff may still intend to add an order. Recording a ₹0 payment was rejected because it creates an inaccurate payment record.

## Production and scale notes

Order checks use a targeted `session_id` and status query. No schema change, migration, cache, or background work is required. A concurrent session update is detected before the close is applied; staff can refresh and retry.

## Risks and assumptions

Closing an unbillable session intentionally retains its rejected orders for history while freeing the table. This assumes a rejected-only session should not produce an invoice or payment.

## Manual steps

None.

## How to test

Run `node --experimental-strip-types --test tests/billing-session.test.mjs`, then open an empty or rejected-only active session in Admin → Dashboard → Bill & Settle. Confirm that payment is unavailable and that closing it releases the table. Confirm that a session with a placed or accepted order still generates and settles a bill.
