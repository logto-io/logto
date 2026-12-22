---
"@logto/core": patch
---

create at most one account in a registration

`POST /api/experience/identification` now responds with `session.identity_conflict` (409) when the current `Register` interaction has already created an account. Retrying after a failed attempt, such as `user.missing_profile`, works as before.

**Breaking**: if your client identifies the user again after the account is created, that request now fails. To add an identifier to the new account, use `POST /api/experience/profile` before submitting. To register another account, start a new interaction with `PUT /api/experience`.
