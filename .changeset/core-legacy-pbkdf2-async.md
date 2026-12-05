---
"@logto/core": patch
---

use async `crypto.pbkdf2` instead of `pbkdf2Sync` for legacy password verification