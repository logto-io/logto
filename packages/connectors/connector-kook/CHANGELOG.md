# @logto/connector-kook

## 0.4.12

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- Updated dependencies [a4b52ce]
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
- Updated dependencies [8ffe0b5]
  - @logto/connector-oauth@1.9.0
  - @logto/connector-kit@5.3.0

## 0.4.11

### Patch Changes

- 0309523: mark credential fields as confidential in built-in connector configuration metadata

  Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.

## 0.4.10

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- 664e6ac: show the provider's actual error message instead of `{}` when a social connector request fails
- Updated dependencies [800eb13]
- Updated dependencies [f33304e]
- Updated dependencies [d89e507]
- Updated dependencies [1b03993]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0
  - @logto/connector-oauth@1.8.0

## 0.4.9

### Patch Changes

- @logto/connector-kit@5.1.1
- @logto/connector-oauth@1.7.9

## 0.4.8

### Patch Changes

- Updated dependencies [4963a55b4]
  - @logto/connector-oauth@1.7.8

## 0.4.7

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
  - @logto/connector-kit@5.1.0
  - @logto/connector-oauth@1.7.7

## 0.4.6

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1
  - @logto/connector-oauth@1.7.6

## 0.4.5

### Patch Changes

- @logto/connector-oauth@1.7.5

## 0.4.4

### Patch Changes

- Updated dependencies [4e25126228]
- Updated dependencies [4e25126228]
  - @logto/connector-kit@5.0.0
  - @logto/connector-oauth@1.7.4

## 0.4.3

### Patch Changes

- @logto/connector-oauth@1.7.3

## 0.4.2

### Patch Changes

- Updated dependencies [462e430445]
- Updated dependencies [7c87ebc068]
  - @logto/connector-kit@4.7.0
  - @logto/connector-oauth@1.7.2

## 0.4.1

### Patch Changes

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
  - @logto/connector-kit@4.6.0
  - @logto/connector-oauth@1.7.1

## 0.4.0

### Minor Changes

- 34964af46: feat: support custom scope in the `getAuthorizationUri` method

  This change allows the `getAuthorizationUri` method in the social connectors to accept an extra `scope` parameter, enabling more flexible authorization requests.

  If the scope is provided, it will be used in the authorization request; otherwise, the default scope configured in the connector settings will be used.

### Patch Changes

- Updated dependencies [0343699d7]
- Updated dependencies [34964af46]
  - @logto/connector-oauth@1.7.0
  - @logto/connector-kit@4.4.0

## 0.3.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

### Patch Changes

- Updated dependencies [2961d355d]
  - @logto/connector-oauth@1.6.0
  - @logto/connector-kit@4.3.0

## 0.2.1

### Patch Changes

- dd8cd13c1: fix kook connector fail with empty banner in user information endpoint response
- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-oauth@1.5.1
  - @logto/connector-kit@4.1.1

## 0.2.0

### Minor Changes

- 4b01ce7c1: add KOOK social connector

### Patch Changes

- Updated dependencies [27d2c91d2]
  - @logto/connector-oauth@1.5.0
