---
"@logto/connector-github": patch
---

report an authorization failure when GitHub rejects a GitHub App refresh token

The connector now returns `ConnectorErrorCodes.AuthorizationFailed`, so applications can prompt the user to reconnect GitHub.
