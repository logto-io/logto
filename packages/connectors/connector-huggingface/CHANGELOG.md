# @logto/connector-huggingface

## 0.4.11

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

## 0.4.10

### Patch Changes

- c4537a0: sync the Hugging Face email address only when Hugging Face reports it as verified

  The connector now reads `email_verified` from the Hugging Face user info and leaves an unverified address in `rawData` only.

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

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

- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-oauth@1.5.1
  - @logto/connector-kit@4.1.1

## 0.2.0

### Minor Changes

- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

### Patch Changes

- Updated dependencies [510f681fa]
  - @logto/connector-oauth@1.4.0

## 0.1.1

### Patch Changes

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
  - @logto/connector-kit@4.0.0
  - @logto/connector-oauth@1.3.1

## 0.1.0

### Minor Changes

- 3e5ffc499: add Hugging Face social connector

### Patch Changes

- Updated dependencies [f9c7a72d5]
  - @logto/connector-oauth@1.3.0
