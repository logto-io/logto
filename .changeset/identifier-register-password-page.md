---
"@logto/experience": patch
---

fix username registration from the identifier register first screen landing on an error page instead of the password page

When a username-only sign-up with a required password started from `first_screen=identifier:register`, submitting the username navigated to a page that does not exist. It now opens the password page, as registration from the main register page does.
