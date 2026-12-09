---
"@logto/core": patch
---

tighten MFA checks in legacy interaction API sign-in

Submitting a legacy `/api/interaction` sign-in now also responds with `session.mfa.require_mfa_verification` (403) in these cases:

- The user's only MFA factors are email or phone verification codes, including ones from a verified primary email or phone.
- A user with `skipMfaOnSignIn` enabled adds another MFA factor, such as backup codes, without verifying an existing one. Sign-ins that add no factor can still skip MFA.
- The verified MFA factor is not one of the user's own factors.

The legacy API cannot verify email or phone codes, so users with no other MFA factor must use the Experience API in these cases. `availableFactors` in the response now lists email and phone code factors too, after any other factors.
