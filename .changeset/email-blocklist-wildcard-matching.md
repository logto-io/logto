---
"@logto/core-kit": minor
---

add `matchesWildcardPattern` and use it to speed up wildcard matching for email blocklist and allowlist items

`matchesWildcardPattern` matches a pattern whose `*` wildcards stand for runs of characters other than line terminators, optionally requiring each run to be non-empty. It takes time proportional to the combined length of the pattern and the value, however many wildcards the pattern has. Each email blocklist and allowlist item matches the same email addresses as before.
