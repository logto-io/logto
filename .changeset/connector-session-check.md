---
"@logto/core": patch
---

accept a connector session only from the connector that started it

Enterprise SSO and social sign-in now respond with a `session.connector_validation_session_not_found` error when a sign-in is completed with a different connector than the one that started it.
