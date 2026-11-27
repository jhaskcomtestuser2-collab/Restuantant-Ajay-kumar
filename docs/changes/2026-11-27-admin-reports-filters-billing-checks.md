# Admin: correct reports, filters everywhere, billing safety checks (2026-11-27)

## Calculation fixes
- Days, weeks and months are counted in India time (IST). Before, "today" started at 05:30 IST on the server (UTC) and custom dates at UTC midnight, so late-night orders landed on the wrong day/month.
- "Last 7 days" really is 7 days (it was 8).
- Rejected orders are no longer counted in order count or average order value.
- Clear money definitions: **Collected** = payments received (incl. GST); **Order value** = food value of valid (not rejected) orders. Dish/table/category numbers use order value and say so.
- Tax/discount totals come from the bills that were actually paid in the period (before: all bills generated, paid or not).
- Busy-hours chart uses IST hours (was UTC hours on the server).
- Category sales match dishes by menu item id (variants like "Pizza (Medium)" were landing in "Specialties").
- Dashboard "Today Orders / Today Sales" always show today (they followed whatever range the Reports tab had selected).
- Billing tab: sessions "closed without bill" were counted as "Paid".
- Reviews: with zero reviews the average showed 5.0; now shows "–".
- Coupons: expired or used-up coupons were counted as "Active".

## Billing safety (bill INV-2026-MWLWT20V-1A2C was short by ₹355.95)
- A new QR order never joins a bill that already has a payment; a fresh session/bill starts.
- A paid bill is locked: it cannot be regenerated, and its orders cannot be edited or rejected.
- "Pay" only succeeds when the recorded payment equals the bill total; otherwise it shows the balance due and does NOT mark the bill paid.
- Every bill create/edit is logged in `invoice.revision_log` (who, when, old/new total). Payments store `recorded_by`.
- New read-only `GET /api/billing/health` + warning panel on Dashboard and Billing: payment ≠ bill total, tables open > 4 h, paid tables still open.

## New filters / UI
- Reports page rebuilt (`components/admin/ReportsPanel.tsx`): date presets (today, yesterday, 7/30 days, this/last month, all, custom), comparison with the previous period, daily trend, money breakdown, payment mix, busy hours, categories, veg/non-veg, searchable dish table, table performance, rejected orders, CSV export.
- Orders: server-side date range, status chips with counts, table filter, search (order #, table, dish, customer), sort, pagination, CSV.
- Billing: date range, status chips (open, dining, bill generated, paid, closed-no-bill), search incl. customer, CSV.
- Customers: last-visit date range, visit segments, sort, pagination, CSV.
- Coupons: live/paused/expired/used-up status, type filter.
- Reviews: date range, rating, table, comment-only, search, sort, pagination, CSV.
- Shared building blocks in `components/admin/AdminUI.tsx`; IST helpers in `lib/report-range.ts`; pure report maths in `lib/reports.ts`.

No existing database records are modified by this change.
