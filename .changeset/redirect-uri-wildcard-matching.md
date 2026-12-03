---
"@logto/core": patch
---

speed up wildcard matching for redirect URIs and CORS origins

Matching a request against wildcard redirect URIs, and checking a CORS origin against them, now takes time proportional to the combined length of the pattern and the URL, however many wildcards a pattern has. Each pattern matches the same URLs as before.
