---
"@logto/experience": patch
---

fix sign-in getting stuck when the user goes back during the steps an application requires through `acr_values`

When an application requested an authentication context through `acr_values`, a user who chose a verification method, verified it, and then pressed the browser's Back button on the next page could not finish signing in:

- On the profile completion page, the trusted device page, or an MFA page required by the tenant's own MFA policy, going back showed the "No verification method available" page.
- On the MFA setup page, when the requested context needs a new factor, going back showed the "Session not found" page.

Going back now returns the user to the step that is still required.
