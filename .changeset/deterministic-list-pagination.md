---
"@logto/core": patch
---

return paginated Management API lists in a stable order

Paging through the following endpoints no longer repeats or skips items because of an unstable row order.

These endpoints had no defined order and are now sorted:

- `GET /api/organizations`: newest first
- `GET /api/sso-connectors`: by connector name, which also applies when the sign-in page offers several SSO connectors for one email domain
- `GET /api/roles/{id}/applications`, `GET /api/organizations/{id}/applications` and `GET /api/applications/{id}/users/{userId}/consent-organizations`: by name
- `GET /api/organization-roles/{id}/scopes`, `GET /api/organization-roles/{id}/resource-scopes`, `GET /api/organizations/{id}/jit/roles`, `GET /api/organizations/{id}/users/{userId}/roles` and `GET /api/organizations/{id}/applications/{applicationId}/roles`: by name when paginated
- `GET /api/organizations/{id}/jit/email-domains`: by email domain when paginated
- `GET /api/organizations/{id}/jit/sso-connectors`: by ID when paginated

`GET /api/users`, `GET /api/roles/{id}/users`, `GET /api/applications`, `GET /api/hooks` and `GET /api/one-time-tokens` are still sorted by creation time, and items created at the same time are now sorted by ID.
