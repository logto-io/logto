---
"@logto/connector-qq": minor
---

allow QQ sign-in with OpenID without requiring UnionID permission

UnionID remains the default in Console and the Management API. To use OpenID, select it in Console or set `config.identityIdType` to `openid` when creating the connector and whenever you replace its configuration through the Management API.

Changing the identifier type or QQ App ID does not migrate existing identities and may prevent users from accessing their accounts.
