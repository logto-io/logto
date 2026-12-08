---
"@logto/tunnel": patch
---

fix file descriptor leaks that could crash the tunnel on Node.js 26 when a static file fails to be read
