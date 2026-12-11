---
"@logto/core": patch
---

return `request.invalid_input` instead of a 500 when a `posix` or `similar_to` search value is not a valid regular expression

A Management API list endpoint searched with `mode=posix` or `mode=similar_to` and a pattern that Postgres cannot compile, such as `(` or `[`, now responds with 400 `request.invalid_input`. Before, the database error `2201B` was not handled and the request failed with 500 `Internal server error.`
