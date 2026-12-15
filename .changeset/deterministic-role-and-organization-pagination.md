---
"@logto/core": patch
---

return paginated roles and application organizations in a stable order

`GET /api/roles`, `GET /api/users/{userId}/roles`, `GET /api/applications/{applicationId}/roles` and `GET /api/applications/{id}/organizations` now sort results by name, so paging through them no longer repeats or skips items because of an unstable row order.
