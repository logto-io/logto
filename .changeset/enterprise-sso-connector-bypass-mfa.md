---
"@logto/core": minor
"@logto/schemas": minor
"@logto/console": minor
"@logto/phrases": minor
---

allow admins to choose whether each enterprise SSO connector bypasses Logto MFA

Turn on **Bypass Logto MFA** on an enterprise SSO connector if its identity provider already enforces MFA. When it is off, the tenant's MFA settings apply to users who sign in or register through the connector, as they do for other sign-in methods.

- Existing connectors are unchanged and keep bypassing Logto MFA.
- New connectors no longer bypass Logto MFA by default. To keep the previous behavior in scripts that create connectors with the Management API, send `bypassMfa: true` in `POST /api/sso-connectors`.
