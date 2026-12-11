---
"@logto/core": patch
---

keep the recent logs default window when `start_time` is blank

An empty `start_time=` was coerced to `0`, so `GET /api/hooks/:id/recent-logs` treated it as an explicit lower bound and returned the whole hook log history instead of the recent entries. A blank value is now read as not supplied, so the 48 hour default window applies again.

`GET /api/logs` and `GET /api/hooks/:id/recent-logs` now return a 400 when a timestamp is outside the range the database can store, instead of failing with a server error. Fractional milliseconds and dates before 1970 keep working.
