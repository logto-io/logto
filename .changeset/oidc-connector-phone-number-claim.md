---
"@logto/connector-oidc": patch
---

read the phone number from the standard `phone_number` and `phone_number_verified` claims

The connector only looked for `phone` and `phone_verified`, which are not OpenID Connect claims, so the phone number from a standard provider was always dropped. A verified `phone_number` is now used, and is converted to the digits-only format Logto stores. A number with an extension is ignored, since Logto cannot store the extension. The old claim names keep working.

A verified phone number from the provider is now saved for new users, and is used to find an existing account to link, like a verified email. Providers only send these claims when the connector's scope includes `phone`.
