# Pre-booking menu printout

## Summary

Added a Print menu action to each admin pre-booking. It produces a clean A4 event-menu sheet with the guest, event details, selected dishes, quantities, and notes.

## What changed

- `components/admin/PrebookingsPanel.tsx`: adds a pop-up print template and a Print menu action for every pre-booking.

## Why this approach

The template is generated only after a staff member clicks Print menu, so it uses the booking data currently displayed in the admin panel and does not create or alter any orders.

## Alternatives considered

Generating a stored PDF was not used because a browser print sheet is immediate, works with existing printer settings, and requires no new storage or third-party PDF service.

## Production and scale notes

The feature is client-side and acts on one loaded booking at a time. It adds no database queries or data writes. Booking text is HTML-escaped before being placed in the print document.

## Risks and assumptions

The browser must allow the print pop-up. Restaurant branding in the template currently uses the established Z CAFE & RESTRO name.

## Manual steps

Allow browser pop-ups for the admin site if the print window is blocked.

## How to test

Run `npx eslint components/admin/PrebookingsPanel.tsx` and `npx tsc --noEmit`. In Admin → Pre-bookings, select Print menu for a booking and confirm the browser print preview lists the correct guest, event, quantities, and notes.
