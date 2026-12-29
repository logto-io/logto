---
"@logto/api": minor
---

allow concurrent token requests to run independently in Cloudflare Workers

Set `deduplicateTokenRequests: false` in `createManagementApi` to give each cache miss its own token request. The client still reuses valid cached tokens. By default, concurrent calls continue to share a token request.
