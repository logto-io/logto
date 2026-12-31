# @logto/connector-mailjunky

## 1.6.5

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- 26c7487: normalize and validate rendered email template fields across email connectors

  Add `renderTemplate`, `renderEmailTemplate`, `parseMailbox`, and post-render optional field guards in `@logto/connector-kit` so template fields are interpolated before validation, and harden `parseSendFrom` to reject invalid override addresses and unresolved placeholders. Update all email connectors to use the shared renderer so empty, whitespace-only, unresolved, or invalid rendered optional fields (such as `replyTo`, `sendFrom`, and Mailgun delivery options) cleanly fall back to connector defaults or are omitted instead of being sent to email providers. In SMTP and Mailgun, name-only `sendFrom` values in i18n email templates are now combined with the configured sender address, and Mailgun `DeliveryConfig.replyTo` now supports Handlebars interpolation and validation.

- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
  - @logto/connector-kit@5.3.0

## 1.6.4

### Patch Changes

- 0309523: mark credential fields as confidential in built-in connector configuration metadata

  Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.

- 33c400c: honor `replyTo` of the i18n email template

  With a custom i18n email template, the MailJunky connector ignored the template's `replyTo`. It now sends it (with handlebars replaced) as `reply_to`, like the SMTP and SendGrid connectors; without it, the behavior is unchanged.

## 1.6.3

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- Updated dependencies [800eb13]
- Updated dependencies [d89e507]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0

## 1.6.2

### Patch Changes

- @logto/connector-kit@5.1.1

## 1.6.1

### Patch Changes

- e7b6e9de1: add SMTP2GO email connector for transactional auth emails via the SMTP2GO send API

  Export shared SMTP mailbox parsing and formatting utilities from `@logto/connector-kit`, and adopt them in the MailJunky connector

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
  - @logto/connector-kit@5.1.0

## 1.6.0

### Minor Changes

- a600a434f6: add MailJunky email connector for transactional auth emails via the MailJunky send API

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1
