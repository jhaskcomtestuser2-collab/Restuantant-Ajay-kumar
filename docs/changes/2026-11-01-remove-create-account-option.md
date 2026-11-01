# Remove create-account option

## Summary

Removed the **Create account** option from the staff sign-in screen. The existing sign-in and password-recovery paths remain available.

## What changed

- `app/auth/page.tsx` — removed the visible create-account mode button and adjusted the remaining sign-in control container.
- `docs/changes/2026-11-01-remove-create-account-option.md` — documents this UI change.

## Why this approach

The request is limited to removing the visible option. Existing registration and authentication endpoints are left unchanged to avoid breaking staff provisioning flows that may use them outside this screen.

## Alternatives considered

Removing the registration API was not chosen because it would be a public API behavior change beyond removing the requested UI option.

## Production and scale notes

No data, schema, API, pagination, caching, or performance changes are required.

## Risks and assumptions

This removes the visible button only. Direct registration links and the existing registration endpoint continue to work for authorized provisioning flows.

## Manual steps

None.

## How to test

1. Open `/auth`.
2. Confirm only **Sign in** is shown in the account-action area.
3. Confirm sign-in and **Forgot password?** still work as before.
