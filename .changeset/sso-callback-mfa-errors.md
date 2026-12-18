---
"@logto/experience": patch
---

fix enterprise SSO stopping with an error when an application requests `acr_values`

When an application requested an authentication context through `acr_values`, enterprise SSO users could not get past the callback page:

- An existing user was sent back to the sign-in page with an error message instead of being asked to verify, or set up, the sign-in method the requested context needs.
- A new user who had to set up an MFA factor to reach the requested context was left on the callback page with an error message.

The enterprise SSO callback now opens the page the response asks for, as the other sign-in methods do.
