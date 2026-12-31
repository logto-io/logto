# @logto/connector-mock-email

## 3.0.5

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- 26c7487: normalize and validate rendered email template fields across email connectors

  Add `renderTemplate`, `renderEmailTemplate`, `parseMailbox`, and post-render optional field guards in `@logto/connector-kit` so template fields are interpolated before validation, and harden `parseSendFrom` to reject invalid override addresses and unresolved placeholders. Update all email connectors to use the shared renderer so empty, whitespace-only, unresolved, or invalid rendered optional fields (such as `replyTo`, `sendFrom`, and Mailgun delivery options) cleanly fall back to connector defaults or are omitted instead of being sent to email providers. In SMTP and Mailgun, name-only `sendFrom` values in i18n email templates are now combined with the configured sender address, and Mailgun `DeliveryConfig.replyTo` now supports Handlebars interpolation and validation.

- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
  - @logto/connector-kit@5.3.0

## 3.0.4

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- Updated dependencies [800eb13]
- Updated dependencies [d89e507]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0

## 3.0.3

### Patch Changes

- @logto/connector-kit@5.1.1

## 3.0.2

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
  - @logto/connector-kit@5.1.0

## 3.0.1

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1

## 3.0.0

### Major Changes

- 4e25126228: update mock connector file paths

  Update the file paths used by mock connectors to store sent messages.

  - `/tmp/logto_mock_email_record.txt` -> `/tmp/logto/mock_email_record.txt`
  - `/tmp/logto_mock_sms_record.txt` -> `/tmp/logto/mock_sms_record.txt`

  This can help create a more consistent and organized structure for the mock connector files, making it easier to manage and mount in the docker environment.

### Patch Changes

- Updated dependencies [4e25126228]
- Updated dependencies [4e25126228]
  - @logto/connector-kit@5.0.0

## 2.3.2

### Patch Changes

- 462e430445: fall back to `TemplateType.Generic` if a usage-specific template is not found
- Updated dependencies [462e430445]
- Updated dependencies [7c87ebc068]
  - @logto/connector-kit@4.7.0

## 2.3.1

### Patch Changes

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
  - @logto/connector-kit@4.6.0

## 2.3.0

### Minor Changes

- 52a618069: add new template type MfaVerification for verification code

If you are using Email/SMS as a MFA method, you should update your connector configuration to include the new template type `MfaVerification` for verification code.

## 2.2.1

### Patch Changes

- Updated dependencies [34964af46]
  - @logto/connector-kit@4.4.0

## 2.2.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

### Patch Changes

- Updated dependencies [2961d355d]
  - @logto/connector-kit@4.3.0

## 2.1.1

### Patch Changes

- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-kit@4.1.1

## 2.1.0

### Minor Changes

- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

## 2.0.2

### Patch Changes

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
  - @logto/connector-kit@4.0.0

## 2.0.1

### Patch Changes

- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [2c10c2423]
  - @logto/connector-kit@3.0.0

## 2.0.0

### Major Changes

- 6befe6014: update `writeFile` path according to the connector type

  - SMS connector: `/tmp/logto_mock_sms_record.txt`
  - Email connector: `/tmp/logto_mock_email_record.txt`

### Minor Changes

- 31e60811d: use Node 20 LTS for engine requirement.

  Note: We mark it as minor because Logto is shipping with Docker image and it's not a breaking change for users.

### Patch Changes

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
