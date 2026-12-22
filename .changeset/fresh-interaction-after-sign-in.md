---
"@logto/core": patch
---

avoid reusing the previous sign-in's data when switching accounts from the consent page

The passkey, social, and enterprise SSO steps now keep only the data of the current attempt.
