---
"@logto/api": minor
---

allow disabling token request deduplication in `createManagementApi`

Set `deduplicateTokenRequests: false` when callers need to cancel token requests independently. Concurrent cache misses then start separate token requests. The client still reuses valid cached tokens.
