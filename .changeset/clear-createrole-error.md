---
"@logto/cli": patch
---

explain the `CREATEROLE` requirement when database seeding fails on role creation

When `logto db seed` or `logto init` fails with PostgreSQL error `42501` (`permission denied to create role`), the CLI now reports why Logto creates tenant roles for Row-Level Security, lists the three roles it expects to create, and explains how to grant `CREATEROLE` before retrying.
