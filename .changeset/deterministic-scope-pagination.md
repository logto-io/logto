---
"@logto/core": patch
---

ensure deterministic ordering for paginated API resource and role permission queries

Added `order by name, id` to paginated scope queries (`GET /resources/:resourceId/scopes` and `GET /roles/:id/scopes`) so permissions cannot repeat or go missing across pages.
