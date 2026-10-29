# Responsive restaurant navigation

## Summary
Improved the public website navbar and the scanned-table customer header so the restaurant identity, navigation, QR action, table number, and live dining actions are easier to understand across phone, tablet, and desktop sizes. Replaced the default browser icon with the restaurant's gold Z mark.

## What changed
- `app/page.tsx`: Rebalanced the public navbar, enlarged interactive targets, improved the responsive menu, and clarified staff and QR actions.
- `app/t/[token]/CustomerTableMenu.tsx`: Reworked the dine-in header into a responsive restaurant, table, kitchen-status, rating, and live-order navigation surface.
- `app/favicon.ico`, `app/icon.png`, and `app/apple-icon.png`: Added correctly sized restaurant marks for browser tabs, search results, and phone home screens.
- `app/layout.tsx`: Removed the old rectangular-logo icon override so Next.js uses the new file-based app icons.
- `components/BrandLogo.tsx` and `public/z-cafe-mark.png`: Replaced the zoomed landscape-image crop with a clean square restaurant mark in every shared navbar logo.

## Why this approach
The existing `BrandLogo`, colors, type styles, and button patterns were reused. The changes stay local to the two existing headers and preserve their current routes, scanner behavior, and customer actions. The icons follow Next.js file conventions and use a square crop of the existing approved logo artwork.

## Alternatives considered
A new shared navbar component was considered, but the public and dine-in headers have different responsibilities and only limited shared structure. Keeping them local avoids a premature abstraction.

## Production and scale notes
The change is presentation-only and adds no data fetching, list processing, caching, or database work. Existing sticky positioning and lightweight CSS transitions are retained.

## Risks and assumptions
The public header assumes the existing home-page section IDs remain unchanged. The dine-in header assumes kitchen status and active-order state continue to be provided by the existing customer menu flow.

## Manual steps
None.

## How to test
1. Run `npm run dev`.
2. Open `/` at mobile, tablet, and desktop widths; verify the navigation menu, section links, QR scanner button, and staff login.
3. Open a valid `/t/[token]` URL; verify the table badge, kitchen status, rating action, and active-order action at the same widths.
4. Run `npm run lint` and `npm run build`.
