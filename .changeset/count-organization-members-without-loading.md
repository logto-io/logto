---
"@logto/core": patch
---

reduce database load and memory use when replacing the members of a large organization

`PUT /api/organizations/{id}/users` no longer loads every current member to check the member quota. The quota behavior is unchanged.
