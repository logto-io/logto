# @logto/connector-smtp

## 1.5.8

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- 26c7487: normalize and validate rendered email template fields across email connectors

  Add `renderTemplate`, `renderEmailTemplate`, `parseMailbox`, and post-render optional field guards in `@logto/connector-kit` so template fields are interpolated before validation, and harden `parseSendFrom` to reject invalid override addresses and unresolved placeholders. Update all email connectors to use the shared renderer so empty, whitespace-only, unresolved, or invalid rendered optional fields (such as `replyTo`, `sendFrom`, and Mailgun delivery options) cleanly fall back to connector defaults or are omitted instead of being sent to email providers. In SMTP and Mailgun, name-only `sendFrom` values in i18n email templates are now combined with the configured sender address, and Mailgun `DeliveryConfig.replyTo` now supports Handlebars interpolation and validation.

- 35b6e6a: allow SMTP relays without authentication to send email when `auth` is omitted or empty
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
  - @logto/connector-kit@5.3.0

## 1.5.7

### Patch Changes

- 0309523: mark credential fields as confidential in built-in connector configuration metadata

  Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.

- 585dfd8: validate SMTP connector config before creating the transport

  The connector now gives nodemailer only the options its config declares, so any other keys in a stored or tested config are ignored when sending, as is `path` under `tls`. Configs that use declared options keep working, including implicit TLS on port 465 when `secure` is not set. The config also declares `dkim` with `domainName`, `keySelector` and `privateKey`: other keys under `dkim` are ignored, and a `dkim` object missing any of the three fails validation.

## 1.5.6

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- Updated dependencies [800eb13]
- Updated dependencies [d89e507]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0

## 1.5.5

### Patch Changes

- @logto/connector-kit@5.1.1

## 1.5.4

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
  - @logto/connector-kit@5.1.0

## 1.5.3

### Patch Changes

- 556640ce38: allow SMTP connector `auth` to omit `user` and `pass` so relays that authorize by source (e.g. IP/VLAN) can be configured without forging credentials
- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1

## 1.5.2

### Patch Changes

- Updated dependencies [4e25126228]
- Updated dependencies [4e25126228]
  - @logto/connector-kit@5.0.0

## 1.5.1

### Patch Changes

- 462e430445: fall back to `TemplateType.Generic` if a usage-specific template is not found
- Updated dependencies [462e430445]
- Updated dependencies [7c87ebc068]
  - @logto/connector-kit@4.7.0

## 1.5.0

### Minor Changes

- 1fb8593659: add full usage types to templates default value

### Patch Changes

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
  - @logto/connector-kit@4.6.0

## 1.4.1

### Patch Changes

- Updated dependencies [34964af46]
  - @logto/connector-kit@4.4.0

## 1.4.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

### Patch Changes

- Updated dependencies [2961d355d]
  - @logto/connector-kit@4.3.0

## 1.3.0

### Minor Changes

- 03ea1f96c: feat: custom email templates in multiple languages via Management API

  ## Details

  Introduce localized email template customization capabilities. This update allows administrators to create and manage multiple email templates for different languages and template types (e.g., SignIn, ForgotPassword) via the management API.

  Email connectors now support automatic template selection based on the user's preferred language. If a template is not available in the user's preferred language, the default template will be used.

  - For client-side API requests, like experience API and user account API, the user's preferred language is determined by the `Accept-Language` header.
  - For server-side API requests, like organization invitation API, email language preference can be set by passing extra `locale` parameter in the `messagePayload`.
  - The email template selection logic is based on the following priority order:
    1. Find the template that matches the user's preferred language detected from the request.
    2. Find the template that matches the default language set in the sign-in experience settings.
    3. Use the default template set in the email connector settings.

  ### Management API

  - `PUT /email-templates`: Bulk create or update email templates.
  - `GET /email-templates`: List all email templates with filter by language and type support.
  - `DELETE /email-templates`: Bulk delete email templates by language and type.
  - `GET /email-templates/{id}`: Get a specific email template by ID.
  - `DELETE /email-templates/{id}`: Delete a specific email template by ID.
  - `PATCH /email-templates/{id}/details`: Update email template details by ID.

  ### Supported email connectors

  - `@logto/connector-aliyun-dm`
  - `@logto/connector-aws-ses`
  - `@logto/connector-mailgun`
  - `@logto/connector-sendgrid-email`
  - `@logto/connector-smtp`

  ### Unsupported email connectors

  The following email connectors have their templates managed at the provider side and do not support reading templates from Logto.
  The user's preferred language will be passed to the provider as the `locale` parameter in the email sending request payload. For i18n support, administrators must manage the template selection logic at the provider side.

  - `@logto/connector-postmark`
  - `@logto/connector-http-email`

### Patch Changes

- Updated dependencies [b0135bcd3]
  - @logto/connector-kit@4.2.0

## 1.2.1

### Patch Changes

- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-kit@4.1.1

## 1.2.0

### Minor Changes

- 6fca3fe3c: enable static custom headers for SMTP connector
- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

## 1.1.3

### Patch Changes

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
  - @logto/connector-kit@4.0.0

## 1.1.2

### Patch Changes

- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [2c10c2423]
  - @logto/connector-kit@3.0.0

## 1.1.1

### Patch Changes

- a7e69bd72: Always show TLS configurations in the admin console.

## 1.1.0

### Minor Changes

- 31e60811d: use Node 20 LTS for engine requirement.

  Note: We mark it as minor because Logto is shipping with Docker image and it's not a breaking change for users.

### Patch Changes

- 570a4ea9e: support `TemplateType`
- 9089dbf84: upgrade TypeScript to 5.3.3
- Updated dependencies [9089dbf84]
- Updated dependencies [31e60811d]
- Updated dependencies [570a4ea9e]
- Updated dependencies [570a4ea9e]
- Updated dependencies [6befe6014]
  - @logto/connector-kit@2.1.0

## 1.0.1

### Patch Changes

- Updated dependencies [d24aaedf5]
  - @logto/connector-kit@2.0.0
