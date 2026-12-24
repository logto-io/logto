---
"@logto/core": minor
"@logto/schemas": minor
"@logto/console": minor
"@logto/phrases": minor
---

allow tenant admins to disable the sign-in live preview and device flow demo together

Both demos stay enabled for existing tenants and default to enabled for development and self-hosted tenants. New production tenants start with both demos disabled. Converting a development tenant to production also disables the demos unless an admin has saved a preference.

Disabling the demos blocks their pages and prevents their OIDC clients from obtaining new tokens. Previously issued access tokens are not revoked.
