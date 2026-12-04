---
"@logto/core": patch
---

limit the cost parameters of Argon2, Bcrypt and PBKDF2 password digests

Argon2 digests must use the standard `$argon2<variant>$v=19$m=…,t=…,p=…$<salt>$<hash>` encoding, with `m` of at most 131,072 KiB, `m` times `t` of at most 1,048,576, and `p` of at most 255. Bcrypt digests must have a cost of at most 14. PBKDF2 `Legacy` expressions must have a key length of at most 64 bytes, and `iterations` times the number of digest-sized key blocks must be at most 2,000,000. `POST /api/users` rejects a digest that does not meet these requirements with a 400 error. A stored digest that does not meet them no longer verifies, so the user needs to reset the password.
