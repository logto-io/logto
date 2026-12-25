---
"@logto/core": patch
---

mask authorization codes, code verifiers, device codes, and client assertions in token request audit logs

New audit log entries for token requests show `******` for the `code`, `code_verifier`, `device_code`, and `client_assertion` parameters instead of their values. Masking of other request parameters is unchanged, and error codes stay readable.
