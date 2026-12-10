---
"@logto/cli": minor
"@logto/core": minor
"@logto/shared": minor
---

support automatic database alteration on startup via `DB_AUTO_ALTERATION`

Self-hosted deployments can set `DB_AUTO_ALTERATION` to a truthy value (such as `true` or `1`, which targets `latest`) or an explicit target version (`latest`, `next`, or a semver version like `v1.47.0`) to apply pending database alterations automatically before Logto starts. Concurrent startups are serialized with a PostgreSQL advisory lock, and the setting is ignored in Logto Cloud.
