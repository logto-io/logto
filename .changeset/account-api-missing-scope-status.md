---
"@logto/core": patch
---

return `401` instead of `400` from the Account API when the access token is missing a required scope

These routes returned `auth.unauthorized` with status `400`, while the other Account API routes use `401` for the same error:

- `PATCH /api/my-account`
- `PATCH /api/my-account/profile`
- `POST` and `DELETE /api/my-account/primary-email`
- `POST` and `DELETE /api/my-account/primary-phone`
- `DELETE /api/my-account/identities/{target}`

The error code is unchanged. Update clients that check for status `400` to detect a missing scope on these routes.

Clients that automatically refresh tokens or trigger re-authentication on `401` should ensure they handle insufficient scopes appropriately, as refreshing a token alone will not grant additional scopes.
