# @logto/connector-oauth

## 1.9.0

### Minor Changes

- 8ffe0b5: start new social connector forms in Console with email sync disabled

  **Disable email sync** starts checked for Amazon, Microsoft Azure AD, DingTalk Web, Facebook, Feishu Web, Naver, OAuth 2.0, social SAML and WeCom. Console warns when you allow sync. Existing connectors and drafts keep their settings.

  To disable sync through the Management API, send `config.disableEmailSync: true` on creation and with each full config replacement. PATCH without `config` preserves the setting.

  Without email matching, unlinked users may get a separate account or, if registration is closed, be unable to sign in. Users can still verify required identifiers separately. Without a primary email, users don't join organizations by email domain or get an implicit email MFA factor, and apps receive no address in the `email` claim. Use a stable user ID for social SAML.

### Patch Changes

- a4b52ce: keep the query of the authorization endpoint when redirecting to the identity provider

  Authorization endpoints that already contain a query, such as the Azure AD B2C endpoint `https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?p=B2C_1_signin`, produced an authorization URL with a second `?`, so the provider did not receive `response_type` and the other parameters as expected. The generic OAuth 2.0 and OIDC social connectors and the OIDC enterprise SSO connector now add their parameters to the existing query.

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- 2ab61ec: report an authorization failure when Google, OAuth2, or OIDC rejects a refresh token with `invalid_grant`

  Connector authors can use `isInvalidGrantResponse(status, body)` to recognize an HTTP 4xx JSON response with this error. The OAuth2 and OIDC connectors also use their default client authentication method during refresh when none is configured.

- Updated dependencies [86a50ad]
- Updated dependencies [2650751]
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
- Updated dependencies [3e2f845]
- Updated dependencies [6b201c7]
  - @logto/shared@3.5.0
  - @logto/connector-kit@5.3.0

## 1.8.1

### Patch Changes

- 0309523: mark credential fields as confidential in built-in connector configuration metadata

  Mark `authToken` (Twilio), `serverToken` (Postmark), `accessToken` (WhatsApp), `apikey` (Yunpian), `apiToken` (GatewayAPI), `authorization` (HTTP Email and HTTP SMS), and SAML private key password fields as confidential so they are masked by default in the Console UI.

## 1.8.0

### Minor Changes

- 1b03993: add a `disableEmailSync` switch to the standard OAuth2 connector

  The connector always synced whatever the user info endpoint mapped to `email` to the user profile. This switch makes that configurable, matching the control the Microsoft Azure AD connector already offers. It is off by default, so existing connectors keep their current behavior.

  The standard OAuth2 protocol carries no verification state for an email address, so the mapped value is taken at face value. Turn this on if you do not want the provider to supply the email address; the value stays available in `rawData`.

### Patch Changes

- f33304e: accept string-typed `expires_in` in token responses

  Some identity providers, such as Criipto, return `expires_in` as a string instead of a number. Social sign-in with the generic OAuth 2.0 and OIDC connectors no longer fails with an invalid response error for these providers.

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- 664e6ac: show the provider's actual error message instead of `{}` when a social connector request fails
- 05678f9: accept token responses that return `scope` as an array

  Some providers, such as Twitch, return `scope` in the token response as a JSON array instead of a space-delimited string. Social sign-in with the generic OAuth 2.0 and OIDC connectors no longer fails with an invalid response error for these providers; the scopes are normalized to a space-delimited string.

- Updated dependencies [800eb13]
- Updated dependencies [d89e507]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [05678f9]
  - @logto/connector-kit@5.2.0

## 1.7.9

### Patch Changes

- Updated dependencies [16f4b2e732]
  - @logto/shared@3.4.3
  - @logto/connector-kit@5.1.1

## 1.7.8

### Patch Changes

- 4963a55b4: upgrade jose from v5 to v6

  These connectors now use jose 6, which runs on the Web Crypto API instead of Node's crypto module. Token signing and ID token verification behave exactly as before.

- Updated dependencies [58cb52c705]
  - @logto/shared@3.4.2

## 1.7.7

### Patch Changes

- Updated dependencies [e7b6e9de1]
- Updated dependencies [b7386a5113]
- Updated dependencies [67b99bba85]
  - @logto/connector-kit@5.1.0
  - @logto/shared@3.4.1

## 1.7.6

### Patch Changes

- Updated dependencies [41a56f79e3]
  - @logto/connector-kit@5.0.1

## 1.7.5

### Patch Changes

- Updated dependencies [3350b13ec8]
  - @logto/shared@3.4.0

## 1.7.4

### Patch Changes

- Updated dependencies [4e25126228]
- Updated dependencies [4e25126228]
  - @logto/connector-kit@5.0.0

## 1.7.3

### Patch Changes

- Updated dependencies [317f9744d1]
  - @logto/shared@3.3.1

## 1.7.2

### Patch Changes

- Updated dependencies [462e430445]
- Updated dependencies [7c87ebc068]
  - @logto/connector-kit@4.7.0

## 1.7.1

### Patch Changes

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
  - @logto/connector-kit@4.6.0

## 1.7.0

### Minor Changes

- 0343699d7: feat: add token storage support to social connectors

  The connector has been updated to support token storage. When enabled, Logto will securely store the token set issued by social providers in the [Secret Vault](https://docs.logto.io/secret-vault/) after successful user authentication. This allows your application to retrieve the access token later and access third-party APIs without requiring the user to reauthenticate. Please check the [Federated token set storage](https://docs.logto.io/secret-vault/federated-token-set) for more details.

- 34964af46: feat: support custom scope in the `getAuthorizationUri` method

  This change allows the `getAuthorizationUri` method in the social connectors to accept an extra `scope` parameter, enabling more flexible authorization requests.

  If the scope is provided, it will be used in the authorization request; otherwise, the default scope configured in the connector settings will be used.

### Patch Changes

- Updated dependencies [34964af46]
  - @logto/connector-kit@4.4.0

## 1.6.0

### Minor Changes

- 2961d355d: bump node version to ^22.14.0

### Patch Changes

- Updated dependencies [2961d355d]
  - @logto/connector-kit@4.3.0
  - @logto/shared@3.2.0

## 1.5.1

### Patch Changes

- e11e57de8: bump dependencies for security update
- Updated dependencies [e11e57de8]
  - @logto/connector-kit@4.1.1
  - @logto/shared@3.1.4

## 1.5.0

### Minor Changes

- 27d2c91d2: adding support for nested attributes

## 1.4.0

### Minor Changes

- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

## 1.3.1

### Patch Changes

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
  - @logto/connector-kit@4.0.0

## 1.3.0

### Minor Changes

- f9c7a72d5: Support `client_secret_basic` and `client_secret_jwt` token endpoint auth method for oauth & oidc connectors

### Patch Changes

- Updated dependencies [21bb35b12]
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

## 1.1.0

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
