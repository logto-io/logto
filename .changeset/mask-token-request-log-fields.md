---
"@logto/core": patch
---

mask authorization codes, code verifiers, and device codes in token request audit logs

New audit log entries for token requests show `******` for the `code`, `code_verifier`, and `device_code` parameters instead of their values. Masking of other request parameters is unchanged, and error codes stay readable.
