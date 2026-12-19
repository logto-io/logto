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

**Disable email sync** starts checked for Amazon, Microsoft Azure AD, DingTalk Web, Facebook, Feishu Web, Naver, OAuth 2.0, social SAML and WeCom. Console warns when you allow sync. Existing connectors and drafts keep their settings.

To disable sync through the Management API, send `config.disableEmailSync: true` on creation and with each full config replacement. PATCH without `config` preserves the setting.

Without email matching, unlinked users may get a separate account or, if registration is closed, be unable to sign in. Users can still verify required identifiers separately. Without a primary email, users don't join organizations by email domain or get an implicit email MFA factor, and apps receive no address in the `email` claim. Use a stable user ID for social SAML.
