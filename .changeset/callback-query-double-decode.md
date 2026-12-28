---
"@logto/experience": patch
---

fix the social and enterprise SSO callback pages failing when a query parameter contains a percent sign

The callback parameters were URL-decoded twice, so an authorization code or error description with a literal `%` crashed the page, and a value such as `a%2Bb` reached the connector as `a+b`.
