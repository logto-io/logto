---
"@logto/experience": patch
---

ask users to agree to the terms on every sign-in path that requires it

- When users must agree on both registration and sign-in, direct enterprise SSO sign-in, Google One Tap, and passkey sign-in (button and autofill) now ask for agreement before continuing. Previously, these paths skipped it.
- When an in-app browser opens a social or enterprise SSO callback in a new WebView, the page now loads the sign-in experience of the application that started the sign-in. Previously, it could load the tenant's default settings.
