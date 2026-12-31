# @logto/connector-oidc

## 1.7.8

### Patch Changes

- a4b52ce: keep the query of the authorization endpoint when redirecting to the identity provider

  Authorization endpoints that already contain a query, such as the Azure AD B2C endpoint `https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?p=B2C_1_signin`, produced an authorization URL with a second `?`, so the provider did not receive `response_type` and the other parameters as expected. The generic OAuth 2.0 and OIDC social connectors and the OIDC enterprise SSO connector now add their parameters to the existing query.

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- 2ab61ec: report an authorization failure when Google, OAuth2, or OIDC rejects a refresh token with `invalid_grant`

  Connector authors can use `isInvalidGrantResponse(status, body)` to recognize an HTTP 4xx JSON response with this error. The OAuth2 and OIDC connectors also use their default client authentication method during refresh when none is configured.

- Updated dependencies [86a50ad]
- Updated dependencies [2650751]
- Updated dependencies [a4b52ce]
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
- Updated dependencies [3e2f845]
- Updated dependencies [8ffe0b5]
- Updated dependencies [6b201c7]
  - @logto/shared@3.5.0
  - @logto/connector-oauth@1.9.0
  - @logto/connector-kit@5.3.0

## 1.7.7

### Patch Changes

- f33304e: accept string-typed `expires_in` in token responses

  Some identity providers, such as Criipto, return `expires_in` as a string instead of a number. Social sign-in with the generic OAuth 2.0 and OIDC connectors no longer fails with an invalid response error for these providers.

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- 664e6ac: show the provider's actual error message instead of `{}` when a social connector request fails
- 05678f9: accept token responses that return `scope` as an array

  Some providers, such as Twitch, return `scope` in the token response as a JSON array instead of a space-delimited string. Social sign-in with the generic OAuth 2.0 and OIDC connectors no longer fails with an invalid response error for these providers; the scopes are normalized to a space-delimited string.

- Updated dependencies [800eb13]
- Updated dependencies [f33304e]
- Updated dependencies [d89e507]
- Updated dependencies [1b03993]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0
  - @logto/connector-oauth@1.8.0

## 1.7.6

### Patch Changes

- Updated dependencies [16f4b2e732]
  - @logto/shared@3.4.3
  - @logto/connector-kit@5.1.1
  - @logto/connector-oauth@1.7.9

## 1.7.5

### Patch Changes

- 4963a55b4: upgrade jose from v5 to v6

  These connectors now use jose 6, which runs on the Web Crypto API instead of Node's crypto module. Token signing and ID token verification behave exactly as before.

- Updated dependencies [4963a55b4]
- Updated dependencies [58cb52c705]
  - @logto/connector-oauth@1.7.8
  - @logto/shared@3.4.2

## 1.7.4

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
- Updated dependencies [67b99bba85]
  - @logto/connector-kit@5.1.0
  - @logto/shared@3.4.1
  - @logto/connector-oauth@1.7.7

## 1.7.3

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1
  - @logto/connector-oauth@1.7.6

## 1.7.2

### Patch Changes

- Updated dependencies [3350b13ec8]
  - @logto/shared@3.4.0
  - @logto/connector-oauth@1.7.5

## 1.7.1

### Patch Changes

- Updated dependencies [4e25126228]
- Updated dependencies [4e25126228]
  - @logto/connector-kit@5.0.0
  - @logto/connector-oauth@1.7.4

## 1.7.0

### Minor Changes

- c8b2caec5c: add trust-unverified-email support for OIDC social connector and OIDC-based enterprise SSO connectors

  - Add `trustUnverifiedEmail` to the OIDC social connector config (default `false`) to allow syncing emails when `email_verified` is missing or false
  - Apply the setting in core OIDC/Azure OIDC SSO connectors and expose it in the Admin Console with new tips and translations

### Patch Changes

- Updated dependencies [317f9744d1]
  - @logto/shared@3.3.1
  - @logto/connector-oauth@1.7.3

## 1.6.2

### Patch Changes

- Updated dependencies [462e430445]
- Updated dependencies [7c87ebc068]
  - @logto/connector-kit@4.7.0
  - @logto/connector-oauth@1.7.2

## 1.6.1

### Patch Changes

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
  - @logto/connector-kit@4.6.0
  - @logto/connector-oauth@1.7.1

## 1.6.0

### Minor Changes

- 0343699d7: feat: add token storage support to social connectors

  The connector has been updated to support token storage. When enabled, Logto will securely store the token set issued by social providers in the [Secret Vault](https://docs.logto.io/secret-vault/) after successful user authentication. This allows your application to retrieve the access token later and access third-party APIs without requiring the user to reauthenticate. Please check the [Federated token set storage](https://docs.logto.io/secret-vault/federated-token-set) for more details.

- 34964af46: feat: support custom scope in the `getAuthorizationUri` method

  This change allows the `getAuthorizationUri` method in the social connectors to accept an extra `scope` parameter, enabling more flexible authorization requests.

  If the scope is provided, it will be used in the authorization request; otherwise, the default scope configured in the connector settings will be used.

### Patch Changes

- Updated dependencies [0343699d7]
- Updated dependencies [34964af46]
  - @logto/connector-oauth@1.7.0
  - @logto/connector-kit@4.4.0

## 1.5.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

### Patch Changes

- 752d406bd: support string-typed boolean claims

  Add an optional `acceptStringTypedBooleanClaims` configuration to `OidcConnectorConfig`, with default value `false`.
  For standard OIDC protocol, some claims such as `email_verified` and `phone_verified` are boolean-typed, but some providers may return them as string-typed. Enabling this option will convert string-typed boolean claims to boolean-typed, which provides better compatibility.
  By enabling this configuration, the connector will accept string-typed boolean ID token claims, such as `email_verified` and `phone_verified`.

- Updated dependencies [2961d355d]
  - @logto/connector-oauth@1.6.0
  - @logto/connector-kit@4.3.0
  - @logto/shared@3.2.0

## 1.4.1

### Patch Changes

- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-oauth@1.5.1
  - @logto/connector-kit@4.1.1
  - @logto/shared@3.1.4

## 1.4.0

### Minor Changes

- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

### Patch Changes

- Updated dependencies [510f681fa]
  - @logto/connector-oauth@1.4.0

## 1.3.1

### Patch Changes

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
  - @logto/connector-kit@4.0.0
  - @logto/connector-oauth@1.3.1

## 1.3.0

### Minor Changes

- f9c7a72d5: Support `client_secret_basic` and `client_secret_jwt` token endpoint auth method for oauth & oidc connectors

### Patch Changes

- Updated dependencies [f9c7a72d5]
- Updated dependencies [21bb35b12]
  - @logto/connector-oauth@1.3.0
  - @logto/shared@3.1.1

## 1.2.0

### Minor Changes

- 57d97a4df: return and store social connector raw data

### Patch Changes

- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [57d97a4df]
- Updated dependencies [2c10c2423]
  - @logto/connector-kit@3.0.0
  - @logto/shared@3.1.0

## 1.1.0

### Minor Changes

- 31e60811d: use Node 20 LTS for engine requirement.

  Note: We mark it as minor because Logto is shipping with Docker image and it's not a breaking change for users.

### Patch Changes

- 9089dbf84: upgrade TypeScript to 5.3.3
- Updated dependencies [acb7fd3fe]
- Updated dependencies [9089dbf84]
- Updated dependencies [31e60811d]
- Updated dependencies [570a4ea9e]
- Updated dependencies [570a4ea9e]
- Updated dependencies [6befe6014]
  - @logto/shared@3.1.0
  - @logto/connector-kit@2.1.0

## 1.0.3

### Patch Changes

- Updated dependencies [d24aaedf5]
  - @logto/connector-kit@2.0.0
  - @logto/shared@3.0.0

## 1.0.2

### Patch Changes

- Updated dependencies [18181f892]
  - @logto/shared@3.0.0

## 1.0.1

### Patch Changes

- Updated dependencies [4945b0be2]
- Updated dependencies [30033421c]
  - @logto/shared@2.0.0
  - @logto/connector-kit@1.1.1
