---
"@logto/core": minor
"@logto/schemas": minor
"@logto/shared": patch
---

expose build integrity status on the self-hosted license endpoint

Self-hosted deployments with a license installed now verify the signed release build manifest in the background and report `buildIntegrity` (`official`, `modified`, or `unofficial`) on `GET /api/systems/license`.
