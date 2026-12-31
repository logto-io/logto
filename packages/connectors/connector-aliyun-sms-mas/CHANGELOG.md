# @logto/connector-aliyun-sms-mas

## 1.1.6

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- 7534710: do not send `uiLocales` as an SMS template parameter when the authentication request has `ui_locales`
- Updated dependencies [86a50ad]
- Updated dependencies [2650751]
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
- Updated dependencies [3e2f845]
- Updated dependencies [6b201c7]
  - @logto/shared@3.5.0
  - @logto/connector-kit@5.3.0

## 1.1.5

### Patch Changes

- 0309523: mark credential fields as confidential in built-in connector configuration metadata

  Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.

## 1.1.4

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- Updated dependencies [800eb13]
- Updated dependencies [d89e507]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0

## 1.1.3

### Patch Changes

- Updated dependencies [16f4b2e732]
  - @logto/shared@3.4.3
  - @logto/connector-kit@5.1.1

## 1.1.2

### Patch Changes

- 606804525: let users enter the aliyun-sms-mas signature as free text, in case Aliyun rotates signatures again in the future
- Updated dependencies [58cb52c705]
  - @logto/shared@3.4.2

## 1.1.1

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
- Updated dependencies [67b99bba85]
  - @logto/connector-kit@5.1.0
  - @logto/shared@3.4.1

## 1.1.0

### Minor Changes

- cfed2f8a52: add Aliyun SMS authentication service connector

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1
