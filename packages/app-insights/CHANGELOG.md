# @logto/app-insights

## 2.1.2

### Patch Changes

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

## 2.1.1

### Patch Changes

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

## 2.1.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

## 2.0.1

### Patch Changes

- e11e57de8: bump dependencies for security update

## 2.0.0

### Major Changes

- c1c746bca: remove application insights for react

### Patch Changes

- a9ccfc738: allow additional telemetry for `trackException()`

## 1.4.0

### Minor Changes

- 31e60811d: use Node 20 LTS for engine requirement.

  Note: We mark it as minor because Logto is shipping with Docker image and it's not a breaking change for users.

### Patch Changes

- 9089dbf84: upgrade TypeScript to 5.3.3

## 1.3.1

### Patch Changes

- cfe4fce51: fix JSON stringify circular structure issue

## 1.3.0

### Minor Changes

- 5a8442712: add custom events and new component

  - implement `getEventName()` to create standard event name with the format `<component>/<event>[/data]`. E.g. `core/sign_in`.
  - four new event components `core`, `console`, `blog`, and `website`.
  - implement `<TrackOnce />` for tracking a custom event once

## 1.2.0

### Minor Changes

- 4331deb6f: support ClickAnalytics plugin
- 748878ce5: add React context and hook to app-insights, fix init issue for frontend projects

## 1.1.0

### Minor Changes

- 352807b16: support setting cloud role name for AppInsights in React

## 1.0.1

### Patch Changes

- 8197885e4: fixed package export for ESM
