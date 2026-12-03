---
"@logto/core": patch
---

reject email addresses with more than one `@`, quoted, bracketed or list syntax, or an empty domain label

APIs that validate an email address now respond with a 400 error to values such as `a@b@c.com`, `a@b.com,c@d.com`, `"a"@b.com`, `a@[1.2.3.4]`, `a@b..com`, `a@b.com.` and addresses that contain a control character. The sign-in experience, Account Center and Console show them as invalid. A user who already has such a primary email keeps it, but it must be changed to an address Logto accepts, or removed, before the user can sign in with it on the sign-in page or before the user details can be saved in the Console.
