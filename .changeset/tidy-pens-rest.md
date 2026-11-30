---
"@logto/schemas": patch
---

limit the profile email of the legacy interaction API to 128 characters

This is the most a user's primary email can hold, so a longer value could never be saved.
