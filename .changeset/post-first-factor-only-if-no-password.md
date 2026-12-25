---
"@logto/core": minor
"@logto/console": minor
"@logto/schemas": minor
---

add `onlyIfNoPassword` to the post first-factor verification action result

Set `onlyIfNoPassword: true` on an `updateUser` result to save the migrated password, profile, custom data, and MFA factors only when the user has no local password yet. The Action event's `user` now includes `hasPassword`. A result that would overwrite an existing password fails with the usual invalid-credentials error; the Action audit log records `password_already_set` as the rejection reason.
