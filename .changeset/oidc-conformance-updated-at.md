---
"@logto/core": minor
"@logto/schemas": minor
"@logto/cli": minor
"@logto/console": minor
"@logto/phrases": minor
---

add a tenant setting to return `updated_at` in seconds as required by the OIDC standard

ID tokens and UserInfo responses can now return `updated_at` in seconds since the Unix epoch, as specified by [OpenID Connect Core §5.1](https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims). This prevents OIDC clients from interpreting millisecond timestamps as dates thousands of years in the future.

New tenants use seconds by default. Existing tenants keep milliseconds until you enable this setting.

To switch to seconds, turn on **Return `updated_at` in seconds** under Console > Tenant settings > OIDC configs > OIDC conformance, or send `PATCH /api/configs/oidc-conformance` with `{"updatedAtInSeconds": true}`.

This setting also applies to SAML apps that map `updated_at`. The `created_at` claim stays in milliseconds.
