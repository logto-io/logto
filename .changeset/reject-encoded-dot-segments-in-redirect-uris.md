---
"@logto/core-kit": patch
---

reject redirect URIs whose path contains mixed percent-encoded dot segments

Such as `%2e.` and `.%2e`. Browsers normalize them to `.` and `..`, so a URI registered as `https://example.com/callback/%2e./admin` resolves to `https://example.com/admin` after the redirect. The redirect URI validator now rejects them the same way it already rejects literal and fully encoded dot segments.
