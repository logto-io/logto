---
"@logto/experience": patch
---

fix enterprise SSO registration stopping with an error when an MFA factor must be set up

When an application requested an authentication context through `acr_values` that a new user could only reach by setting up an MFA factor, registering through enterprise SSO left the user on the callback page with an error message. The enterprise SSO callback now opens the MFA page the response asks for, as the other sign-in methods do.
