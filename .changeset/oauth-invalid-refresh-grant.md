---
"@logto/connector-kit": minor
"@logto/connector-oauth": patch
"@logto/connector-oidc": patch
---

report an authorization failure when Google, OAuth2, or OIDC rejects a refresh token with `invalid_grant`

Connector authors can use `isInvalidGrantResponse(status, body)` to recognize an HTTP 400 JSON response with this error. The OAuth2 and OIDC connectors also use their default client authentication method during refresh when none is configured.
