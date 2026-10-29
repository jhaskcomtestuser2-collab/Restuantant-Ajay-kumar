# Homepage Event Pre-booking
## Summary
Added a homepage party and event booking modal with a minimum 24-hour notice, guest count, live menu selection, and optional notes. Added a manager-only admin workspace to review and update the resulting pre-bookings.

## What changed
- `app/page.tsx`: aligned the hero content, added modal booking entry points, and removed staff-login actions from the public homepage.
- `components/EventPrebookingForm.tsx`: added the responsive booking form, live menu picker, validation states, unsaved-change handling, and success feedback.
- `app/api/prebookings/route.ts`: added rate-limited public creation and manager-only paginated listing.
- `app/api/prebookings/[id]/route.ts`: added manager-only status transitions.
- `components/admin/PrebookingsPanel.tsx` and `app/admin/page.tsx`: added the event pre-booking admin tab with filters, menu details, guest details, and status actions.
- `lib/prebooking.ts`, `lib/mongo-store.ts`, and `lib/types.ts`: added validation, menu snapshots, data access, and shared types.
- `lib/mongodb.ts` and `scripts/setup-mongodb.mjs`: added pre-booking indexes and schema validation.
- `tests/prebooking.test.mjs` and `package.json`: added focused validation tests.

## Why this approach
The public form sends menu IDs only. The server validates the 24-hour rule, guest limits, and current menu availability, then stores item names and prices as snapshots so admin records stay accurate if the menu changes later. The modal keeps the detailed form off the main homepage until a guest asks to book.

## Alternatives considered
A permanently visible homepage form was rejected because it made the restaurant landing page too long. A free-text menu field was rejected because it would create inconsistent menu data for staff.

## Production and scale notes
Admin reads are capped at 50 records per page with a cursor and a maximum API limit of 100. Indexes cover deduplication, status/event-time filtering, and newest-first listing. Menu items are validated in one batch query, avoiding N+1 database reads. Public submissions are rate-limited to five attempts per IP per hour.

## Risks and assumptions
“Maximum one day before” is implemented as a minimum of 24 hours of advance notice. A booking request is not a confirmed reservation until a manager confirms it. The in-memory rate limiter is per application instance; a shared limiter would be needed for strict multi-instance enforcement.

## Manual steps
Run `npm run db:setup` during deployment to apply the collection validator and indexes explicitly. Runtime startup also creates the required indexes if the setup command is not run first.

## How to test
1. Run `npm run test:prebooking`.
2. Run `npm run lint` and `npm run build`.
3. On `/`, click **Book a party or event**, select a date at least 24 hours away, add dishes, and submit.
4. On `/admin?tab=prebookings`, confirm the guest count, menu, notes, and event time, then test Confirm, Decline, Complete, and Cancel transitions.
