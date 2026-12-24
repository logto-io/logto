---
"@logto/console": minor
"@logto/core": minor
"@logto/experience": minor
"@logto/phrases": minor
"@logto/phrases-experience": minor
"@logto/schemas": minor
---

show returning users the sign-in method they used last time

Turn on **Show last sign-in method** in Logto Console, under the advanced options of the sign-up and sign-in settings, or set `showLastSignInMethod` with `PATCH /api/sign-in-exp`. It is off by default.

When more than one sign-in method is available, the sign-in page marks the one last used for the application in that browser, such as a social provider, passkey, enterprise SSO, or email. The browser stores only the type of method and the social connector ID, never the email address, phone number, or username.

For custom sign-in pages, `POST /api/experience/submit` returns the method as `signInMethod` when the setting is on.
