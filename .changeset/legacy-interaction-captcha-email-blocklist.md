---
"@logto/core": patch
---

apply the CAPTCHA, email blocklist and secondary sign-up identifier settings to the legacy interaction API

- When CAPTCHA is enabled, signing in, registering and resetting a password with a password or verification code through `/api/interaction` respond with `session.captcha_required` (422). The legacy API can't carry a CAPTCHA token, so use the Experience API instead. Social and single sign-on skip CAPTCHA, as they do in the Experience API.
- Registering with an email that the blocklist settings don't allow, or adding one during sign-in, is refused. Existing users can still sign in with the email they already have.
- Registering without a required secondary sign-up identifier responds with `user.missing_profile` (422). The legacy API can't take secondary identifiers, except an email or phone number from a social identity, so use the Experience API instead. Single sign-on skips this check, and social registration can when the sign-in experience allows it.
