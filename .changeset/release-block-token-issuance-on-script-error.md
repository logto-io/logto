---
"@logto/console": minor
"@logto/core": minor
"@logto/phrases": patch
---

support blocking token issuance when a custom JWT script fails

Use this setting when a script decides who can get a token, so a failing script does not let a request through. When it is on, a script failure rejects the token request with `invalid_request`. Failures include errors thrown by the script, such as a failed call to an external service, and the script runner being unavailable.

- **Console**: Find the setting in the "Error handling" tab of a custom JWT script. It is on by default for new scripts.
- **Management API**: Set `blockIssuanceOnError` on `PUT` or `PATCH /api/configs/jwt-customizer/{tokenTypePath}`. When omitted, `PUT` turns it off and `PATCH` keeps the saved value.

Existing scripts keep the setting off, so tokens are still issued without the custom claims when the script fails. Calls to `api.denyAccess()` always reject the request with `access_denied`, whatever the setting is.
