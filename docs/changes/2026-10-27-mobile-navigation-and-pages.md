# Mobile navigation and page responsiveness

## Summary
Added active-section navigation, live open/closed status, and Call/WhatsApp shortcuts to the public navbar. Improved mobile sizing, overflow handling, navigation controls, and dialogs across the public, staff, manager, kitchen, customer-menu, and presentation surfaces.

## What changed
- `app/api/settings/route.ts` and `lib/types.ts`: Exposed a server-computed restaurant open status to the public website.
- `app/page.tsx`: Added scroll-aware active links, live status, contact shortcuts, and icon-led mobile navigation.
- `app/layout.tsx` and `app/globals.css`: Added safe global horizontal and mobile-dialog boundaries.
- `app/auth/page.tsx`: Reduced phone padding, improved card sizing, and made the policy dialog fit short screens.
- `app/admin/page.tsx`: Improved the mobile command bar, drawer touch targets, and workspace spacing.
- `app/kitchen/page.tsx`: Made command groups scroll safely on narrow screens and enlarged touch controls.
- `app/t/[token]/CustomerTableMenu.tsx`: Prevented header and service-alert crowding on small phones.
- `app/presentation/page.tsx`: Made controls, slide cards, palettes, and wide tables usable on phones.

## Why this approach
The existing components, routes, colors, and state flows remain intact. Responsive behavior is added at the narrowest useful layer, while open status is calculated by the same server-side business rule already used by table ordering.

## Alternatives considered
A separate mobile site was rejected because it would duplicate business logic and drift from the desktop experience. A large shared navigation abstraction was also unnecessary because the public, manager, kitchen, and customer headers serve different tasks.

## Production and scale notes
The new open-status calculation is constant time and reuses existing settings. Active-section highlighting reads three fixed section positions per animation frame while scrolling; it does not add network requests or unbounded work.

## Risks and assumptions
WhatsApp uses the restaurant phone number from settings after removing non-digits. The status shown on the website reflects QR-ordering availability and configured opening/closing times in the restaurant timezone.

## Manual steps
None.

## How to test
1. Run `npm run dev`.
2. Check `/`, `/auth`, `/admin`, `/kitchen`, `/presentation`, and a valid `/t/[token]` URL at 320px, 375px, 768px, and desktop widths.
3. On `/`, scroll through Food Items, Ambiance, and Location and confirm the active link follows the visible section.
4. Verify Call and WhatsApp links use the configured restaurant phone number.
5. Change ordering hours/status in manager settings and confirm the public open/closed indicator updates after refresh.
6. Run focused lint, TypeScript checking, and `npm run build`.
