# Advanced analytics and custom date range

## Summary

Added manager-only custom date reporting and operational metrics to the Live Analytics screen. The report now shows kitchen queue health, settlement coverage, rejection rate, completed tickets, and revenue efficiency per served table.

## What changed

- `app/admin/page.tsx` adds a custom start/end date control and operational metric cards to the existing reports view.
- `app/api/reports/route.ts` accepts the protected `custom` date range and date parameters.
- `lib/mongo-store.ts` validates custom dates, applies an inclusive date window, and calculates operational metrics from orders, invoices, payments, and tables.
- `lib/types.ts` defines the extended report contract.
- `lib/mongodb.ts` adds date indexes for invoice and payment report filters.

## Why this approach

The calculations stay on the server, so the UI never has to load all historical records. Custom end dates are inclusive for predictable manager reporting. Existing order and settlement records provide reliable operational signals without introducing new stored fields.

## Alternatives considered

Kitchen preparation duration was not added because the current order model stores only the latest update timestamp, not each status transition. Deriving a duration from it would be inaccurate.

## Production and scale notes

MongoDB filters by report date before data is read, with a 5,000-record safety limit already used by reports. New descending indexes support invoice and payment date filtering. This is backward-compatible and can be rolled back by removing the UI/API fields; indexes are safe to retain.

## Risks and assumptions

Custom dates use UTC calendar boundaries because stored report timestamps are ISO timestamps. The settlement rate compares invoices generated during the range with payments recorded during the range; an invoice paid later is therefore counted in the later payment period, not as settled in its original invoice period.

## Manual steps

None. Index creation runs automatically when the application next connects to MongoDB.

## How to test

1. Sign in as a manager and open Admin → Reports & Sales.
2. Select Custom, choose a valid start/end date, and select Apply.
3. Confirm all sales, order, and operational cards refresh for the selected inclusive window.
4. Run `npx eslint app/admin/page.tsx app/api/reports/route.ts lib/mongo-store.ts lib/types.ts lib/mongodb.ts` and `npx tsc --noEmit`.
