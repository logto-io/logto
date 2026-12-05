---
"@logto/tunnel": patch
---

close file handle in `finally` when `readFile` fails after `open`