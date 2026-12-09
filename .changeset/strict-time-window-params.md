---
"@logto/core": patch
---

keep the recent logs default window when `start_time` is blank

An empty `start_time=` was coerced to `0`, so `GET /hooks/:id/recent-logs` treated it as an explicit lower bound and returned the whole hook log history instead of the recent entries. A blank value is now read as not supplied, so the 48 hour default window applies again.

Timestamps below `0` or above `Number.MAX_SAFE_INTEGER` now return a 400 instead of reaching `to_timestamp()` and surfacing as a database error. Fractional milliseconds keep working.
