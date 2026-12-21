---
"@logto/api": minor
---

support explicit Management API scopes and a read-only scope preset in `createManagementApi`

- Add an optional `scopes` array to `createManagementApi` to request specific Management API scopes instead of `all` (requires a Logto version with fine-grained Management API scopes)
- Export `readonlyManagementApiScopes` and `ClientCredentialsError` from `@logto/api/management` for read-only client setup and token error handling
- Validate returned token scopes as a non-empty subset of requested scopes before caching, logging a one-time warning when some requested scopes are not granted and throwing `ClientCredentialsError` when none are granted or unexpected scopes are returned
