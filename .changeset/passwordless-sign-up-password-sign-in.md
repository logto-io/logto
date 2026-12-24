---
"@logto/core": patch
---

allow password-only sign-in for email or phone identifiers that are not used in passwordless sign-up

When sign-up does not require a password, verification code sign-in is now required only for the identifiers used to sign up. For example, you can use phone number and verification code for sign-up and sign-in while keeping email address and password as another sign-in method. Previously, saving this configuration failed with the `sign_in_experiences.code_sign_in_must_be_enabled` error.
