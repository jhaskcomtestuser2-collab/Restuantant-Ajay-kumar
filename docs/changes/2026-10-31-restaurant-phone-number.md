# Restaurant phone number update

## Summary

Updated the restaurant's default public contact number to 7033230579. The number is stored in international format so telephone and WhatsApp links work correctly.

## What changed

- `lib/mongo-store.ts`: Sets the default restaurant settings phone number to `+91 70332 30579`.
- `app/page.tsx`: Updates the homepage fallback contact number.
- `app/admin/page.tsx`: Updates printed invoice and admin preview fallbacks.
- `lib/invoice-pdf.ts`: Updates the PDF invoice fallback.

## Why this approach

The website uses configurable restaurant settings. Updating the shared default and all local fallbacks keeps fresh installations and settings-load failures consistent without changing an existing database record.

## Alternatives considered

Directly changing the database was not used because this task must not modify production data or services.

## Production and scale notes

This is a constant-only update with no schema, migration, query, or performance impact. Existing settings continue to take precedence, preserving current configuration behavior.

## Risks and assumptions

An already initialized database may still contain the previous phone number. In that case, the number must be updated through the Admin Settings screen.

## Manual steps

If the running database already has restaurant settings, sign in as a manager and save `+91 70332 30579` under Admin Settings > Phone Number.

## How to test

1. Run `npm run dev`.
2. Open the homepage and verify the Call and WhatsApp actions target `+917033230579`.
3. Generate an invoice without a configured settings phone and verify it displays `+91 70332 30579`.
