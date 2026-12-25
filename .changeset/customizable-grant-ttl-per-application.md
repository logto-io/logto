---
"@logto/console": minor
"@logto/core": minor
"@logto/phrases": minor
"@logto/schemas": minor
---

support customizable grant TTL per application

You can now configure the authorization grant time-to-live (TTL) per application instead of relying solely on the 180-day default.

- **Management API & schema**: Configure `customClientMetadata.grantTtlInDays` as an integer between `1` and `365` days on `POST /api/applications` and `PATCH /api/applications/:id` (default: `180` days).
- **OIDC grant enforcement**: Newly created interactive user grants for the application expire after the configured duration, capping refresh-token-backed authorizations even when refresh token rotation is enabled. Existing grants keep their original expiration.
- **Admin Console**: Configure **Grant time to live (TTL) in days** under Application details → Settings → Refresh token (clear the field to fall back to the 180-day default), with contextual guidance when configured above or below the refresh token TTL.
