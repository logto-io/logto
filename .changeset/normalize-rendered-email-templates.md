---
"@logto/connector-kit": minor
"@logto/connector-sendgrid-email": patch
"@logto/connector-aliyun-dm": patch
"@logto/connector-aws-ses": patch
"@logto/connector-mailgun": patch
"@logto/connector-smtp": patch
"@logto/connector-smtp2go-email": patch
"@logto/connector-mailjunky": patch
"@logto/connector-mock-email": patch
---

normalize and validate rendered email template fields across email connectors

Add `renderTemplate`, `renderEmailTemplate`, `parseMailbox`, `parseMailboxList`, and post-render optional field guards in `@logto/connector-kit` so template fields are interpolated before validation, and harden `parseSendFrom` to reject invalid override addresses and unresolved placeholders. Update all email connectors to use the shared renderer so empty, whitespace-only, unresolved, or invalid rendered optional fields (such as `replyTo`, `sendFrom`, and Mailgun delivery options) cleanly fall back to connector defaults or are omitted instead of being sent to email providers. In SMTP and Mailgun, name-only `sendFrom` values in i18n email templates are now combined with the configured sender address, and Mailgun `DeliveryConfig.replyTo` now supports Handlebars interpolation and validation.
