---
"@logto/core": patch
---

respect the Account Center `passkey` field control in `GET /api/my-account/mfa-verifications`

Previously, `GET /api/my-account/mfa-verifications` only checked `fields.mfa` and ignored `fields.passkey`, unlike `POST`, `PATCH /:verificationId/name`, and `DELETE`. When `fields.mfa` was `Off` and `fields.passkey` was `Edit` or `ReadOnly`, Account Center could register passkeys but failed to list them.

Now `GET /api/my-account/mfa-verifications`:

- allows access when either `fields.mfa` or `fields.passkey ?? fields.mfa` is `ReadOnly` or `Edit`
- filters returned verifications so WebAuthn passkeys are returned only when passkeys are readable and non-WebAuthn MFA factors are returned only when `fields.mfa` is readable
