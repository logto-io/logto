---
"@logto/core": patch
---

apply the sign-up identifier settings consistently when registering through the Experience API

When no sign-up identifier is enabled, `POST /api/experience/identification` now creates a user only from a social identity, an enterprise SSO identity or the email of a one-time token.

> **Breaking**: if your client registers users with a username, email or phone number while no sign-up identifier is enabled, those requests now fail with `user.sign_in_method_not_enabled` (422). Enable the identifier in the sign-up settings to keep accepting them.
