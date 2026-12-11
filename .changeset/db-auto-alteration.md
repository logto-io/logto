---
"@logto/cli": minor
"@logto/core": minor
"@logto/shared": minor
---

support automatic database alteration on startup via `DB_AUTO_ALTERATION`

Self-hosted deployments can set `DB_AUTO_ALTERATION` to a truthy value (such as `true` or `1`, or `latest`) to apply released database alterations automatically before Logto starts, or `next` to include unreleased alterations (for example, on the `edge` image). Concurrent deployments are serialized with a PostgreSQL transaction-scoped advisory lock, and the setting is ignored in Logto Cloud.

Because automatic alterations run inside the container startup window, large databases or deployments with tight startup probes (such as the Helm chart's default `startupProbe`) should continue using the CLI or the Helm migrate Job so long-running migrations are not killed and retried mid-flight. In addition, startup initialization failures now exit with status code `1`, which may cause `restart: on-failure` policies to restart on misconfiguration.
