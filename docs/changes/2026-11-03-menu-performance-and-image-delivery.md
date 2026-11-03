# Menu performance and image delivery

## Summary

Improved the customer QR menu's perceived and actual loading performance. Dish cards and detail sheets now request compact Cloudinary derivatives rather than original uploads, and the public menu response is briefly cacheable.

## What changed

- `lib/dish-image.ts`: builds Cloudinary URLs with automatic format/quality and menu-appropriate dimensions; other image hosts remain unchanged.
- `app/t/[token]/CustomerTableMenu.tsx`: uses those derivatives for menu cards and detail images, with asynchronous image decoding, intrinsic dimensions, and an accessible “Photo coming soon” fallback when a saved image is empty or cannot load.
- `app/t/[token]/CustomerTableMenu.tsx`: also gives cart rows a stable composite key, preventing a malformed or duplicate menu item ID from causing React duplicate-key errors.
- `app/t/[token]/CustomerTableMenu.tsx`: gives every cart line its own identifier so Dry/Gravy, variants, and add-on choices can be incremented, decremented, or removed independently with instant total updates. Customer name and phone are independently optional.
- `app/api/menu/route.ts`: removes an unused settings database read and adds a 60-second public menu cache for customer requests.
- `tests/dish-image.test.mjs`: covers transformed and non-Cloudinary image URLs.
- `scripts/update-rolls-maggi-pasta-images.mjs`: validates, uploads, and maps the first 10 requested missing images as a single guarded bulk operation.
- `scripts/update-second-menu-image-batch.mjs`: validates, uploads, and maps the next 10 requested images across the Rolls/Maggi and Shakes/Coffee categories.
- `scripts/update-final-drinks-desserts-images.mjs`: validates, uploads, and maps the final nine requested drinks and dessert images.

## Why this approach

Cloudinary can resize, crop, choose a modern format, and adjust quality at its CDN edge. This avoids downloading full-resolution originals on customers' phones without breaking manager-entered image URLs from another host. A short cache speeds repeat scans while the order endpoint still validates every item against current availability.

## Alternatives considered

Using Next's `Image` component was not selected because the menu permits manager-entered non-Cloudinary URLs, while the current image allow-list only accepts Cloudinary. Expanding the global allow-list would weaken that boundary and could still reject future URLs.

## Production and scale notes

The menu response can be served from the browser/CDN for 60 seconds and stale-revalidated for five minutes, reducing repeated MongoDB reads. Dish image bandwidth scales with rendered card size rather than source image size. Ordering remains authoritative on the server, so a stale catalogue cannot result in an unavailable dish being ordered.

## Risks and assumptions

The image optimization applies only to normal Cloudinary `image/upload` URLs. Existing non-Cloudinary URLs keep their prior behaviour. A menu availability change can take up to 60 seconds to appear on a previously cached customer menu. The fallback does not create or assign missing dish photos; those remain a separate menu-data task.

## Manual steps

Run `npm run db:update:rolls-maggi-pasta` or `npm run db:update:second-menu-batch` only after confirming the configured MongoDB and Cloudinary environment is the intended one.

## How to test

Run `node --experimental-strip-types --test tests/dish-image.test.mjs`, `npm run lint`, and `npm run build`. For either asset update, first run its script without `--apply`, then run its matching npm command. Open a table QR URL, check image URLs in the browser network panel for `f_auto,q_auto` transformations, then open a dish detail sheet.
