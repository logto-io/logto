---
"@logto/core": patch
---

fix intermittent failures when concurrent Account API requests retrieve the same expired social or enterprise SSO access token

Logto now coordinates the refresh so the requests don’t reuse a refresh token the provider has already invalidated. When Logto returns `429`, wait for the delay in `Retry-After` before retrying.

For social connections, if the provider rejects the refresh token (`401`), ask the user to reconnect their social account. An unreachable social provider or an unexpected response returns `502`.
