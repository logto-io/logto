---
"@logto/core-kit": patch
---

reject redirect URIs whose path contains mixed percent-encoded dot segments

Mixed forms such as `%2e.` and `.%2e` are normalized by browsers to `.` and `..`, so a URI registered as `https://example.com/callback/%2e./admin` resolves to `https://example.com/admin` after the redirect. The redirect URI validator now rejects them the same way it already rejects literal and fully encoded dot segments.

The check also runs on the shape the URL parser actually reads, so a backslash used as a separator, a tab or newline inside a segment, the one slash form `https:/host/...`, and leading or trailing spaces no longer hide a dot segment.
