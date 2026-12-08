---
"@logto/core": patch
---

reject blank and out of range `start_time` and `end_time` query params with a 400

An empty `start_time=` was coerced to `0`, so the hook recent logs endpoint dropped its 48 hour default window and returned every entry instead of the recent ones. Values outside the safe integer range now also fail the guard instead of reaching `to_timestamp()` and surfacing as a database error.
