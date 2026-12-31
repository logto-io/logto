# @logto/account

## 0.10.0

### Minor Changes

- 2650751: ask users to approve third-party app permissions for each organization they share

  Third-party apps now keep a separate approval for each organization. For example, when Alice signs in to TaskBoard, a third-party project management app, and selects her Engineering organization, she approves the permissions TaskBoard requests for Engineering. TaskBoard can't use that approval for another organization or for tokens that aren't tied to an organization; each needs its own approval. Approvals add up: when TaskBoard later requests a permission Alice hasn't approved, she approves it on top of her earlier approvals, even for a permission you enable for the app after this release that Alice's role already allows. The consent screen shows only the permissions requested this time. It marks those already approved, including on other devices, as Consented. Approvals for permissions the app leaves out stay saved.

  Existing users may see the consent screen again when:

  - An app requests an enabled API or organization permission that their earlier authorization lacked or rejected because they didn't have a role for it then.
  - An app requests `organization_id` with the `urn:logto:scope:organizations` scope for an organization they haven't approved yet.

  Authorizations created before this release keep their user-level permissions.

  Until a user approves, `prompt=none` returns `consent_required`, so start an interactive authorization request. Refreshing a token never opens the consent screen: refreshed tokens leave out unapproved permissions. Tokens still require a role for each permission. Once a user approves a permission, gaining its role later doesn't require approval again. First-party apps and Client ID Metadata Document (CIMD) clients are unaffected.

  Users can review and revoke this access themselves in Account Center, and admins can do so in the user details page of the Console. Revoking access to one organization keeps the app's other access. Revoking all access removes the app's user-level and organization approvals and its authorizations on every device. Access tokens already issued stay valid until they expire. The Account API adds `DELETE /api/my-account/applications/{applicationId}/consent-organizations/{organizationId}` and `DELETE /api/my-account/applications/{applicationId}`, the Management API adds `DELETE /api/applications/{id}/users/{userId}/consent`, and both grants list endpoints return `applicationConsents`.

  #### Custom consent pages

  Custom consent pages built on `GET /api/interaction/consent` and `POST /api/interaction/consent` should move to the new format. When the GET response includes `organizationConsent: true`, submit `organizationConsent: true` and `approvedScopes` with every user-level scope and every scope of the selected organization that the page shows, including previously approved ones from `consentedResourceScopes`. The built-in consent page already does this.

  Pages that still use the old format keep working, but the format is deprecated, so move to the new format as soon as you can. We will announce it in advance before we remove support for the old format.

### Patch Changes

- c88d5ad: fix the default country calling code of the phone number input for Arabic, Czech and Swedish

  Arabic defaulted to Argentina (+54), Czech to the United States (+1) and Swedish to El Salvador (+503). They now default to Egypt (+20), Czechia (+420) and Sweden (+46). A region in the language tag, such as `es-MX`, still takes precedence.

- 86a50ad: ignore keyboard actions during IME composition in interactive inputs and controls

## 0.9.0

### Minor Changes

- 32abb20: let users choose email and SMS 2-step verification instead of enrolling everyone with an email or phone

  A new sign-in experience setting, `mfa.verificationCodeEnrollment`, decides who counts as enrolled in the email and SMS verification code MFA factors. `Implicit` keeps the current behavior: every user with a primary email or phone is enrolled. In `Explicit` mode, email or phone counts only for users who enrolled it, so enabling these factors no longer turns on MFA for every user, and new users see the full factor list when they set up 2-step verification. Existing tenants stay in `Implicit` mode until they switch in Console > Multi-factor auth; new tenants start in `Explicit` mode.

  - Binding an email or phone as an MFA factor now stores an `EmailVerificationCode` or `PhoneVerificationCode` record in both modes. During sign-in onboarding, users can enroll the email or phone already on their account by verifying a code sent to it.
  - Users can add and remove email and SMS MFA in Account Center through the Account API. Admins can add and remove these factors through the Management API, and view and remove them in the Console.
  - The Account and Management API MFA verification lists and the custom JWT `user.mfaVerificationFactors` include the new types for users who have a record.

### Patch Changes

- e76847b: label icon-only buttons in the sign-in experience and Account Center for screen readers, and let Space activate the country code selector

  Screen readers now announce the clear buttons on identifier and password fields as "Clear", and the close buttons on dialogs and the sign-in experience navigation bar as "Close". The navigation bar's back button is announced as "Back" on mobile, where its text is hidden. The arrow button of select fields is announced by the field label along with whether its options are expanded. The country code selector and its options now respond to Space as well as Enter.

- 805da84: prevent users who are required to use MFA from turning off MFA verification on sign-in

  Users who are required to use MFA by an admin or by an organization that requires MFA are now always asked for MFA verification on sign-in, even if they previously turned off 2-step verification. The Account Center hides the 2-step verification toggle for these users, and `GET /api/my-account/mfa-settings` returns a new `required` field that indicates whether MFA verification on sign-in is required for the user.

## 0.8.0

### Minor Changes

- 249bfda: forward `login_hint` from Account Center URLs to the sign-in page

  Add `login_hint=` to any Account Center URL (for example, `https://auth.foo.com/account/security?login_hint=foo@example.com`) to pre-fill the identifier on the sign-in page when the user needs to sign in. The hint only pre-fills the field, so users can still sign in with a different identifier.

- e8c954a: create self-service personal access tokens in Account Center

  Users can create, rename, and revoke personal access tokens on the Security page of Account Center when the tenant enables the personal access token field. Each token is shown only once at creation and expires within 365 days. The same operations are available through the Account API under `/api/my-account/personal-access-tokens`.

- d65a8dc: support OIDC step-up authentication for Account Center and developer applications

  Clients can request `acr_values` and `max_age` and receive `acr`, `amr`, and `auth_time` in ID tokens, access tokens, and introspection responses. The built-in Account Center now authorizes sensitive Account API operations with a fresh first-party `urn:logto:acr:1fa` access token instead of a separate verification record, and the legacy permission-verification runtime is removed.

### Patch Changes

- 713f77a: stop showing the "Powered by Logto" mark while Account Center loads when Logto branding is hidden

## 0.7.0

### Minor Changes

- c5bd438: add MFA trusted devices with configurable policies and device management

  Configure tenant-wide trusted-device policies and organization-level restrictions. After completing MFA, users can choose whether to trust their device on a dedicated page at the end of sign-in or sign-up, then skip repeated MFA on that browser. Manage trusted devices through Console, Account Center, the Management API, and the Account API, and subscribe to device lifecycle webhooks.

## 0.6.0

### Minor Changes

- c377946617: add a user menu with sign out to the Account Center header
- b64d46d495: unify social callback URI between Sign-in Experience and Account Center
- 8b2aaab9b0: add dynamic app support (OAuth Client ID Metadata Documents)

  The dynamic app lets compatible public clients, such as MCP clients, connect to your tenant without registering an application. Following the OAuth Client ID Metadata Documents (CIMD) draft, such a client presents a public HTTPS URL as its `client_id`, and Logto fetches the client metadata from that URL.

  Enable it from the dynamic app card in the third-party app section on the create application page in Console. The switch is tenant-level and off by default, and requires the OIDC provider SSRF protection to be active. Control what dynamic app clients can request with the permission settings on the dynamic app page.

## 0.5.0

### Minor Changes

- 3d38ae2074: add account center session management

  Users can now configure and use the account center Sessions page to review active sessions and connected third-party applications.

- c1ff0c114: release account center profile page, custom profile fields at sign-up, and experience/account avatar upload from dev feature gates

  The collect-user-profile sign-up flow now respects the explicit `signUpProfileFields` list instead of always showing the full catalog. The account center profile page and avatar upload endpoints are no longer gated behind a dev feature flag.

- bcd517bacf: add independent Account Center passkey controls for passkey sign-in

  Admins can now configure passkey visibility separately from MFA in Account Center, and users can manage passkeys plus their passkey sign-in prompt preference when passkey sign-in is enabled.

- 67b99bba85: apply the tenant username policy in sign-in experience and account center username forms

  Usernames entered during sign-up, profile fulfillment, and account center editing are validated against the tenant username policy with localized inline errors. The dedicated username pages (continue flow and account center) state the policy requirements in their page description, and the sign-up identifier form surfaces the full requirements sentence when an entered username violates the policy.

### Patch Changes

- 72820ac41e: prevent theme flash in sign-in experience and account center

  Sign-in experience and account center now apply tenant theme, platform, and brand color before the app hydrates, reducing flashes of the wrong theme during initial page load.

## 0.4.1

### Patch Changes

- 32c40b1ad: clarify Account Center 2-step verification toggle label
- 2ae0a420f: fix social linking callback in Account Center to preserve connector id

  Render the callback through React Router so `useParams()` can correctly read the `connectorId` from the URL and avoid incorrectly showing "social sign-in method is not enabled"

- 7c30c2adb: fix: silently re-authenticate Account Center on user info error instead of forcing the login screen

  When `/api/my-account` returns an error (e.g. a stale access token after a user switch on the same browser), Account Center now redirects with `prompt=none` so the OIDC provider can re-authenticate via the existing session cookie. If no valid session is available the provider answers with `error=login_required` and Account Center falls back to the previous `prompt=login` behavior, preserving the stale-state cleanup invariant from #8313 / #8554 / #8590.

- be5fa483a2: redirect expired account center sessions without flashing the manual sign-in error

## 0.4.0

### Minor Changes

- d4570beed5: add the account center security page

  End users can now manage their account security from the account center:

  - `@logto/account` ships the `/account/security` route with social account linking and unlinking, MFA 2-step verification, and account deletion.
  - `@logto/console` exposes the delete-account URL field on the sign-in experience account center settings, and surfaces the account center and social prebuilt UI entries.

## 0.3.0

### Minor Changes

- 67463a9ed6: add support for replacing authenticator app via a dedicated `/authenticator-app/replace` route in Account Center, with a new PUT endpoint in Account API for idempotent TOTP replacement.
- 343410f2b0: support `identifier` URL parameter on OOTB Account Center to pre-fill identifier input fields
- 4ab0497277: support overriding the out-of-the-box account center language with the ui_locales URL parameter.

### Patch Changes

- 6eb14455a0: improve Account Center password forms for better browser autofill and password manager support

## 0.2.0

### Minor Changes

- 32d1562699: add out-of-the-box account center app

  Summary

  - Release the Account Center single-page app as a built-in Logto application for end users.
  - Support profile updates for primary email, phone, username, and password with verification flows.
  - Provide MFA management for TOTP, backup codes (download/regenerate), and passkeys (WebAuthn), including rename and delete actions.
  - Gate sensitive operations behind password/email/phone verification and surface dedicated success screens.

  To learn more about this feature, please refer to the documentation: https://docs.logto.io/end-user-flows/account-settings/by-account-api
