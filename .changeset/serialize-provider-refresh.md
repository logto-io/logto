---
"@logto/core": patch
---

fix intermittent failures when concurrent Account API requests retrieve the same expired social access token

Logto now coordinates the refresh so the requests don’t reuse a refresh token the provider has already invalidated. If refresh is busy (`429`), retry shortly. If the provider rejects the refresh token (`401`), ask the user to reconnect their social account. An unreachable provider or an unexpected response returns `502`.
