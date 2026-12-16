---
"@logto/connector-amazon": minor
"@logto/connector-azuread": minor
"@logto/connector-dingtalk-web": minor
"@logto/connector-facebook": minor
"@logto/connector-feishu-web": minor
"@logto/connector-naver": minor
"@logto/connector-oauth": minor
"@logto/connector-saml": minor
"@logto/connector-wecom": minor
---

start new social connector forms in Console with email sync disabled

When you create an Amazon, Microsoft Azure AD, DingTalk Web, Facebook, Feishu Web, Naver, OAuth 2.0 or WeCom connector in Console, **Disable email sync** starts checked. The social SAML factory declares the same form default. Console still hides social SAML from the creation picker. Existing connectors and drafts keep their settings. Uncheck it to allow sync. Console warns you when a social connector with this switch allows email sync.

The Management API keeps the setting optional. To turn sync off, send `config.disableEmailSync: true` on creation and with every full config replacement. A PATCH without `config` leaves it untouched. Supplying `config` replaces it in full, so omitting the setting can re-enable sync.

With sync disabled, Logto skips provider email for primary email and account matching. Linked identities and phone matches still work. An unmatched user can create a separate account when registration is open or be refused in sign-in-only mode. Use a stable mapped ID for social SAML because a transient NameID can change at each sign-in.

During registration, Logto asks for missing required identifiers unless the social exception applies. Verifying an existing identifier can offer linking when verification-code sign-in is enabled. Users who register without a primary email miss email-domain organization membership and lack the implicit email MFA factor. Mandatory email MFA can require enrollment at sign-up. An organization requiring MFA can deny an organization token until an eligible factor is configured. Apps receive no address through the standard `email` claim until the user adds a primary email.
