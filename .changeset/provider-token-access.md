---
"@logto/console": minor
"@logto/core": minor
"@logto/phrases": minor
"@logto/schemas": minor
---

let first-party machine-to-machine apps retrieve social provider access tokens from Secret Vault

In Logto Console, open **Provider token access** on the app and grant access to a social connector with token storage enabled. The grant covers every user linked through that connector, even after they sign out of Logto.

Call `GET /api/users/{userId}/social-connectors/{connectorId}/access-token` with the app’s own Management API token and the `all` scope. Only give `all` to trusted apps because they can also manage their own connector grants.

Both the Management API and Account API return `identity_id` so you can verify the linked account before using the token. Logto keeps refresh tokens in Secret Vault and records grants, revocations, and token retrievals in the audit log.
