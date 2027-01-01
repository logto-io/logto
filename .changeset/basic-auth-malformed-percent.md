---
"@logto/core": patch
---

return the standard OIDC error instead of a server error for a malformed percent-encoding in the `Authorization: Basic` header

A request to an OIDC endpoint (such as `/oidc/token`) with a client ID or secret containing an invalid percent-encoding (for example a stray `%`) in the `Authorization: Basic` header made the app secret transpilation middleware throw a `URIError`, which surfaced as a `500`. Such credentials are now left untouched and handled by `oidc-provider`, as for any other invalid credentials.
