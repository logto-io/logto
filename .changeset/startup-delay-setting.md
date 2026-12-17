---
"@logto/shared": patch
"@logto/core": patch
---

add an environment variable to delay when Logto starts accepting requests

Set `STARTUP_DELAY_SECONDS` to the number of seconds to wait. In a rolling deployment, this lets the previous instance keep serving until traffic has settled. There is no delay by default.
