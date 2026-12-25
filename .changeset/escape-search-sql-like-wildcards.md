---
"@logto/core": patch
---

match `_` and `\` literally when searching with `q` in the organization Management API endpoints

Previously, `_` matched any single character and `\` was treated as an escape character, so a search could return unrelated results or miss exact matches. `%` still works as a wildcard, and values that already escape these characters (`\%`, `\_`, or `\\`) keep working.
