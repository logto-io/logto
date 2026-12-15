---
"@logto/core": patch
---

ensure deterministic ordering for paginated API resource and role permission queries

Permissions returned by `GET /resources/:resourceId/scopes` and `GET /roles/:id/scopes` are now sorted by name, so pages no longer repeat or skip entries.
