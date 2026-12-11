---
"@logto/core": minor
---

add Management API endpoint to verify a user's TOTP code

Added `POST /api/users/{userId}/mfa-verifications/totp/verify` (requires the `all` scope) so backends can verify a user's TOTP code outside of a sign-in interaction. Returns `204` on success, `400` on invalid/replayed/missing TOTP or Sentinel lockout, and `404` if the user does not exist. Replay protection and Sentinel lockout state are shared with sign-in TOTP verification, and successful checks update the factor's `lastUsedAt` timestamp.
