---
"@logto/console": patch
---

keep verification code disabled for MFA-only sign-in identifiers when disabling the sign-up password

When passwordless sign-up uses a different identifier, toggling off "Create your password" no longer enables verification code sign-in for an identifier already used by MFA, and its disabled checkbox explains the MFA restriction. Identifiers used for passwordless sign-up, including secondary identifiers and email or phone sign-up, still require verification code sign-in and explain the sign-up restriction first.
