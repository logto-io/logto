---
"@logto/core": minor
"@logto/console": minor
"@logto/schemas": minor
---

add `onlyIfNoPassword` to the post first-factor verification action result

Set `onlyIfNoPassword: true` on an `updateUser` result to save the migrated password, profile, custom data, and MFA factors only when the user has no local password yet. The Action event's `user` now includes `hasPassword`, and a result that would overwrite an existing password is rejected with `password_already_set`.
