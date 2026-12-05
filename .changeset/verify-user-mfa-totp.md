---
"@logto/core": minor
---

add Management API endpoint to verify a user's TOTP code

Added `POST /api/users/{userId}/mfa-verifications/totp/verify` to verify a user's TOTP code from a backend outside of a sign-in interaction. It enforces time-step replay protection via `lastUsedTimeStep` and rate-limits repeated failed attempts through Sentinel (`MfaTotp`).
