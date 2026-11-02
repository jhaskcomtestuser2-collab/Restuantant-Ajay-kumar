# Pre-booking menu print and layout improvements

## Summary

Improved the admin event pre-booking card for large selected menus, made menu printing work without opening a popup tab, and added a visible event reference ID.

## What changed

- `components/admin/PrebookingsPanel.tsx`: uses a temporary hidden print frame, adds `EVT-` references, and makes the menu list scroll independently.

## Why this approach

The print frame avoids popup blockers while preserving the dedicated A4 print template. Limiting the on-screen menu list height prevents a long event menu from making the whole card difficult to use.

## Alternatives considered

Opening the printable sheet in a new tab was retained initially but rejected because browsers can block it. A server-generated PDF was not needed for this print-only workflow.

## Production and scale notes

The reference ID is derived from the existing immutable booking ID. The UI renders the full menu but bounds the visible list to a scroll area, so long menus do not expand the card without limit.

## Risks and assumptions

Browser print dialogs still depend on browser and printer settings. The reference ID is a short display reference, while the full booking ID remains stored in MongoDB.

## Manual steps

None.

## How to test

In Admin → Event Pre-bookings, click Print menu and confirm the print dialog opens without a popup warning. Create or load a booking with many menu items and confirm its menu list scrolls independently and the visible `EVT-` reference matches the print sheet.
