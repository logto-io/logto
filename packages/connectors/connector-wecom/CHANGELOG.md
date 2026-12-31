# @logto/connector-wecom

## 0.8.0

### Minor Changes

- 8ffe0b5: start new social connector forms in Console with email sync disabled

  **Disable email sync** starts checked for Amazon, Microsoft Azure AD, DingTalk Web, Facebook, Feishu Web, Naver, OAuth 2.0, social SAML and WeCom. Console warns when you allow sync. Existing connectors and drafts keep their settings.

  To disable sync through the Management API, send `config.disableEmailSync: true` on creation and with each full config replacement. PATCH without `config` preserves the setting.

  Without email matching, unlinked users may get a separate account or, if registration is closed, be unable to sign in. Users can still verify required identifiers separately. Without a primary email, users don't join organizations by email domain or get an implicit email MFA factor, and apps receive no address in the `email` claim. Use a stable user ID for social SAML.

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- Updated dependencies [86a50ad]
- Updated dependencies [2650751]
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
- Updated dependencies [3e2f845]
- Updated dependencies [6b201c7]
  - @logto/shared@3.5.0
  - @logto/connector-kit@5.3.0

## 0.7.0

### Minor Changes

- 51564b0: add a `disableEmailSync` switch to the WeCom connector

  The connector always synced the `email` field returned by WeCom to the user profile. This switch makes that configurable, matching the control the Microsoft Azure AD and standard OAuth2 connectors already offer. It is off by default, so existing connectors keep their current behavior.

### Patch Changes

- 0309523: mark credential fields as confidential in built-in connector configuration metadata

  Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.

## 0.6.4

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- Updated dependencies [800eb13]
- Updated dependencies [d89e507]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0

## 0.6.3

### Patch Changes

- Updated dependencies [16f4b2e732]
  - @logto/shared@3.4.3
  - @logto/connector-kit@5.1.1

## 0.6.2

### Patch Changes

- Updated dependencies [58cb52c705]
  - @logto/shared@3.4.2

## 0.6.1

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
- Updated dependencies [67b99bba85]
  - @logto/connector-kit@5.1.0
  - @logto/shared@3.4.1

## 0.6.0

### Minor Changes

- 9e000e650d: fetch user profile details via additional APIs

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1

## 0.5.3

### Patch Changes

- Updated dependencies [4e25126228]
- Updated dependencies [4e25126228]
  - @logto/connector-kit@5.0.0

## 0.5.2

### Patch Changes

- Updated dependencies [462e430445]
- Updated dependencies [7c87ebc068]
  - @logto/connector-kit@4.7.0

## 0.5.1

### Patch Changes

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
  - @logto/connector-kit@4.6.0

## 0.5.0

### Minor Changes

- 34964af46: feat: support custom scope in the `getAuthorizationUri` method

  This change allows the `getAuthorizationUri` method in the social connectors to accept an extra `scope` parameter, enabling more flexible authorization requests.

  If the scope is provided, it will be used in the authorization request; otherwise, the default scope configured in the connector settings will be used.

### Patch Changes

- Updated dependencies [34964af46]
  - @logto/connector-kit@4.4.0

## 0.4.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

### Patch Changes

- Updated dependencies [2961d355d]
  - @logto/connector-kit@4.3.0

## 0.3.2

### Patch Changes

- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-kit@4.1.1

## 0.3.1

### Patch Changes

- 763dd60cd: fix wecom connector platform, should be `Universal` instead of `null`

## 0.3.0

### Minor Changes

- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

## 0.2.1

### Patch Changes

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
  - @logto/connector-kit@4.0.0

## 0.2.0

### Minor Changes

- 57d97a4df: return and store social connector raw data

### Patch Changes

- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [2c10c2423]
  - @logto/connector-kit@3.0.0
