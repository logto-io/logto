---
"@logto/connector-qq": minor
---

allow QQ sign-in with OpenID without requiring UnionID permission

Console preselects OpenID for new QQ connectors. Existing connectors without an explicit choice continue to use UnionID. To use OpenID through the Management API, set `config.identityIdType` to `openid` when creating the connector and whenever you replace its configuration.

Changing the identifier type or QQ App ID does not migrate existing identities and may prevent users from accessing their accounts.
