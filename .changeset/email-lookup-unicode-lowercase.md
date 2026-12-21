---
"@logto/core": patch
---

match an email address to an account only when both have the same Unicode lower-case form

Email lookups no longer rely on the database's locale-dependent lower-casing alone.
