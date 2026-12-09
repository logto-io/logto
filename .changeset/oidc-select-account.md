---
"@logto/core": minor
"@logto/experience": minor
"@logto/phrases-experience": minor
"@logto/schemas": minor
---

support OIDC `prompt=select_account` for single-session account selection

When an authorization request includes `prompt=select_account` and an active session exists, users can confirm continuing with the current account (preserving the original `auth_time` while still applying consent and authentication requirements) or choose to use another account, which signs out and replaces the current session when signing in with a different account. Without an active session, Logto proceeds directly to standard sign-in.
