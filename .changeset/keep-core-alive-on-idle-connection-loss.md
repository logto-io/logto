---
"@logto/core": patch
"@logto/cli": patch
---

keep Logto running when PostgreSQL closes a connection

Previously, the whole process exited when an idle database connection was lost, for example during a database restart, a failover, or a network reset. Logto now logs the error and opens a new connection for the next query. A database restart while Logto is connecting is now retried as well.
