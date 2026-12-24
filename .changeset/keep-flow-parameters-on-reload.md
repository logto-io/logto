---
"@logto/experience": patch
"@logto/core": patch
---

keep the requested language and organization when a sign-in page is reloaded

Reloading a hosted sign-in or registration page, or returning from a social or enterprise SSO provider, dropped the `ui_locales` and `organization_id` of the authentication request, so the page switched to the default language and lost the organization branding. Both values are now kept until the next authentication request. The page is also rendered on the server in the language requested by `ui_locales`.
