---
"@logto/console": minor
"@logto/core": minor
"@logto/phrases": minor
"@logto/schemas": minor
---

support app-level terms of use, privacy policy, and agreement policy for first-party applications

Each first-party application can now set its own terms of use URL, privacy policy URL, and policy for agreeing to terms. Any field left empty falls back to the tenant's sign-in experience settings.

- **Console**: The application's "Branding" tab is now "Sign-in experience" for first-party applications, with a new "Terms & privacy" section. Turning on the app-level sign-in experience requires at least one customized setting. App colors follow the tenant's colors until you change them. Turning it off also clears the application's terms settings.
- **Management API**: `PUT /api/applications/{applicationId}/sign-in-experience` accepts `agreeToTermsPolicy`. Set it to `null` to use the tenant's policy.

Upgrade note: terms of use and privacy policy URLs already saved on first-party applications through the Management API had no effect before. They now replace the tenant's URLs on those applications' sign-in pages. Review the saved values before upgrading, and clear any you don't want to show.

Users who already have a session are not asked to agree again, because they can be signed in to another first-party application without seeing its sign-in page.

Third-party applications are unchanged: their terms of use and privacy policy URLs still appear only on the consent screen.
