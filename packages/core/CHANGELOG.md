# Change Log

## 1.48.0

### Minor Changes

- a968577: support app-level terms of use, privacy policy, and agreement policy for first-party applications

  Each first-party application can now set its own terms of use URL, privacy policy URL, and policy for agreeing to terms. Any field left empty falls back to the tenant's sign-in experience settings.

  - **Console**: The application's "Branding" tab is now "Sign-in experience" for first-party applications, with a new "Terms & privacy" section. Turning on the app-level sign-in experience requires at least one customized setting. App colors follow the tenant's colors until you change them. Turning it off also clears the application's terms settings.
  - **Management API**: `PUT /api/applications/{applicationId}/sign-in-experience` accepts `agreeToTermsPolicy`. Set it to `null` to use the tenant's policy.

  Upgrade note: terms of use and privacy policy URLs already saved on first-party applications through the Management API had no effect before. They now replace the tenant's URLs on those applications' sign-in pages. Review the saved values before upgrading, and clear any you don't want to show.

  Users who already have a session are not asked to agree again, because they can be signed in to another first-party application without seeing its sign-in page.

  Third-party applications are unchanged: their terms of use and privacy policy URLs still appear only on the consent screen.

- 45f5fa6: show each application's favicon or logo in the Applications list

  In **My apps** and **Third-party apps**, the Console uses the application's saved favicon or logo and falls back to the app type icon when no image is available.

  To retrieve these image URLs through the Management API, pass `includeBranding=true` and either `page` or `page_size` to `GET /api/applications`. The response stays unchanged when you omit `includeBranding`.

- c76144d: support customizable grant TTL per application

  You can now configure the authorization grant time-to-live (TTL) per application instead of relying solely on the 180-day default.

  - **Management API & schema**: Configure `customClientMetadata.grantTtlInDays` as an integer between `1` and `365` days on `POST /api/applications` and `PATCH /api/applications/:id` (default: `180` days).
  - **OIDC grant enforcement**: Newly created interactive user grants for the application expire after the configured duration, capping refresh-token-backed authorizations even when refresh token rotation is enabled. Existing grants keep their original expiration.
  - **Admin Console**: Configure **Grant time to live (TTL) in days** under Application details → Settings → Refresh token (clear the field to fall back to the 180-day default), with contextual guidance when configured above or below the refresh token TTL.

- afa703a: support FCaptcha as a self-hosted CAPTCHA provider

  [FCaptcha](https://docs.webdecoy.com/fcaptcha/quickstart/) checks for bots in the background without asking users to solve a visual puzzle.

  In Console > Security > CAPTCHA, select FCaptcha, enter your instance endpoint, site key, and verification secret, then enable CAPTCHA. You can also configure the provider through `PUT /api/captcha-provider` with `type: "FCaptcha"`.

- 1d26c6b: add fine-grained access control for the Management API

  Machine-to-machine applications can now request granular built-in Management API permissions (such as `read:users`, `create:hooks`, `update:organizations`, and `delete:applications`) in addition to the existing `all` scope.

  - **Scoped M2M authorization & enforcement**: Management API routes enforce least-privilege scope policies (defaulting undeclared write and privileged routes to `all`), mask sensitive credentials in scoped responses, and restrict code-execution fields (`customCss`, `customContent`, `customUiAssets`, `customUiCsp`) to `all`.
  - **Console role configuration**: The role permission picker groups built-in Management API scopes into full-access, read-only, and write sections with inline descriptions and a one-click "Select all read-only scopes" shortcut, and clarifies multi-role scope union behavior on M2M assignment modals.
  - **Database seeding & quota alignment**: New installations and existing tenants receive the built-in Management API scope catalog via `db seed` and database alterations without changing existing `all` grants, and built-in Management API scopes are excluded from `scopesPerRoleLimit`.

  Upgrade note: the database alteration backfills the built-in Management API scope catalog onto every non-admin tenant's Management API resource. Before writing, it checks for existing custom Management API scopes (possible to create through the API before v1.16) whose names collide with built-in scopes—such as `read:users`—and that are already assigned to any role. If any such role grants exist, the alteration stops with an error listing sample `tenant:scope` pairs so legacy roles do not silently inherit built-in Management API capabilities. Revoke or remove those legacy role grants and rerun the alteration.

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

- 5c9347b: add a tenant setting to return `updated_at` in seconds as required by the OIDC standard

  ID tokens and UserInfo responses can now return `updated_at` in seconds since the Unix epoch, as specified by [OpenID Connect Core §5.1](https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims). This prevents OIDC clients from interpreting millisecond timestamps as dates thousands of years in the future.

  New tenants use seconds by default. Existing tenants keep milliseconds until you enable this setting.

  To switch to seconds, turn on **Return `updated_at` in seconds** under Console > Tenant settings > OIDC configs > OIDC conformance, or send `PATCH /api/configs/oidc-conformance` with `{"updatedAtInSeconds": true}`.

  This setting also applies to SAML apps that map `updated_at`. The `created_at` claim stays in milliseconds.

- 6bb7857: support OIDC `prompt=select_account` for single-session account selection

  When an authorization request includes `prompt=select_account` and an active session exists, users can confirm continuing with the current account (preserving the original `auth_time` while still applying consent and authentication requirements) or choose to use another account, which signs out and replaces the current session when signing in with a different account. Without an active session, Logto proceeds directly to standard sign-in.

- 6c74eb8: add `onlyIfNoPassword` to the post first-factor verification action result

  Set `onlyIfNoPassword: true` on an `updateUser` result to save the migrated password, profile, custom data, and MFA factors only when the user has no local password yet. The Action event's `user` now includes `hasPassword`. A result that would overwrite an existing password fails with the usual invalid-credentials error; the Action audit log records `password_already_set` as the rejection reason.

- 9ad2706: let first-party machine-to-machine apps retrieve social provider access tokens from Secret Vault

  In Logto Console, open **Provider token access** on the app and grant access to a social connector with token storage enabled. The grant covers every user linked through that connector, even after they sign out of Logto.

  Call `GET /api/users/{userId}/social-connectors/{connectorId}/access-token` with the app’s own Management API token and the `all` scope. Only give `all` to trusted apps because they can also manage their own connector grants.

  Both the Management API and Account API return `identity_id` so you can verify the linked account before using the token. Logto keeps refresh tokens in Secret Vault and records grants, revocations, and token retrievals in the audit log.

- 85b1200: show build integrity status for licensed self-hosted deployments

  The License page shows whether your deployment runs an official Logto release. Console warns about modified or unofficial builds without affecting licensed features.

- e75bac3: show returning users the sign-in method they used last time

  Turn on **Show last sign-in method** in Logto Console, under the advanced options of the sign-up and sign-in settings, or set `showLastSignInMethod` with `PATCH /api/sign-in-exp`. It is off by default.

  When more than one sign-in method is available, the sign-in page marks the one last used for the application in that browser, such as a social provider, passkey, enterprise SSO, or email. The browser stores only the type of method and the social connector ID, never the email address, phone number, or username.

  For custom sign-in pages, `POST /api/experience/submit` returns the method as `signInMethod` when the setting is on.

- e902853: allow admins to skip tenant MFA for individual social connectors

  Enable **Skip MFA** on a social connector to skip standard MFA verification and enrollment when users sign in or register through it. The setting is off by default. Explicit user or organization requirements, Adaptive MFA, and MFA requested by the app still apply.

- f4cd69c: allow tenant admins to disable the sign-in live preview and device flow demo together

  Both demos stay enabled for existing tenants and default to enabled for development and self-hosted tenants. New production tenants start with both demos disabled. Converting a development tenant to production also disables the demos unless an admin has saved a preference.

  Disabling the demos blocks their pages and prevents their OIDC clients from obtaining new tokens. Previously issued access tokens are not revoked.

- e380a88: add Management API endpoint to verify a user's TOTP code

  Added `POST /api/users/{userId}/mfa-verifications/totp/verify` (requires the `all` scope) so backends can verify a user's TOTP code outside of a sign-in interaction. Returns `204` on success, `400` on invalid/replayed/missing TOTP or Sentinel lockout, and `404` if the user does not exist. Replay protection and Sentinel lockout state are shared with sign-in TOTP verification, and successful checks update the factor's `lastUsedAt` timestamp.

### Patch Changes

- ee57774: return `401` instead of `400` from the Account API when the access token is missing a required scope

  These routes returned `auth.unauthorized` with status `400`, while the other Account API routes use `401` for the same error:

  - `PATCH /api/my-account`
  - `PATCH /api/my-account/profile`
  - `POST` and `DELETE /api/my-account/primary-email`
  - `POST` and `DELETE /api/my-account/primary-phone`
  - `DELETE /api/my-account/identities/{target}`

  The error code is unchanged. Update clients that check for status `400` to detect a missing scope on these routes.

  Clients that automatically refresh tokens or trigger re-authentication on `401` should ensure they handle insufficient scopes appropriately, as refreshing a token alone will not grant additional scopes.

- 2010a2e: keep MFA backup codes in legacy interaction API errors out of telemetry
- 1bc00c2: accept a connector session only from the connector that started it

  Enterprise SSO and social sign-in now respond with a `session.connector_validation_session_not_found` error when a sign-in is completed with a different connector than the one that started it.

- fdf4c0c: prevent legacy PBKDF2 password verification from blocking the event loop
- 2d3bb9f: reduce database load and memory use when replacing the members of a large organization

  `PUT /api/organizations/{id}/users` no longer loads every current member to check the member quota. The quota behavior is unchanged.

- d151878: return paginated Management API lists in a stable order

  Paging through the following endpoints no longer repeats or skips items because of an unstable row order.

  These endpoints had no defined order and are now sorted:

  - `GET /api/organizations`: newest first
  - `GET /api/sso-connectors`: by connector name, which also applies when the sign-in page offers several SSO connectors for one email domain
  - `GET /api/roles/{id}/applications`, `GET /api/organizations/{id}/applications` and `GET /api/applications/{id}/users/{userId}/consent-organizations`: by name
  - `GET /api/organization-roles/{id}/scopes`, `GET /api/organization-roles/{id}/resource-scopes`, `GET /api/organizations/{id}/jit/roles`, `GET /api/organizations/{id}/users/{userId}/roles` and `GET /api/organizations/{id}/applications/{applicationId}/roles`: by name when paginated
  - `GET /api/organizations/{id}/jit/email-domains`: by email domain when paginated
  - `GET /api/organizations/{id}/jit/sso-connectors`: by ID when paginated

  `GET /api/users`, `GET /api/roles/{id}/users`, `GET /api/applications`, `GET /api/hooks` and `GET /api/one-time-tokens` are still sorted by creation time, and items created at the same time are now sorted by ID.

- 5b4f2ba: return paginated roles and application organizations in a stable order

  `GET /api/roles`, `GET /api/users/{userId}/roles`, `GET /api/applications/{applicationId}/roles` and `GET /api/applications/{id}/organizations` now sort results by name, so paging through them no longer repeats or skips items because of an unstable row order.

- f33c6c2: ensure deterministic ordering for paginated API resource and role permission queries

  Permissions returned by `GET /resources/:resourceId/scopes` and `GET /roles/:id/scopes` are now sorted by name, so pages no longer repeat or skip entries.

- e12d7e3: match an email address to an account only when both have the same Unicode lower-case form

  Email lookups no longer rely on the database's locale-dependent lower-casing alone.

- a209995: match `_` and `\` literally when searching with `q` in the organization Management API endpoints

  Previously, `_` matched any single character and `\` was treated as an escape character, so a search could return unrelated results or miss exact matches. `%` still works as a wildcard, and values that already escape these characters (`\%`, `\_`, or `\\`) keep working.

- dd85e0b: apply the sign-up identifier settings consistently when registering through the Experience API

  When no sign-up identifier is enabled, `POST /api/experience/identification` now creates a user only from a social identity, an enterprise SSO identity or the email of a one-time token.

  > **Breaking**: if your client registers users with a username, email or phone number while no sign-up identifier is enabled, those requests now fail with `user.sign_in_method_not_enabled` (422). Enable the identifier in the sign-up settings to keep accepting them.

- aa95849: avoid reusing the previous sign-in's data when switching accounts from the consent page

  The passkey, social, and enterprise SSO steps now keep only the data of the current attempt.

- 8a84e42: return `request.invalid_input` instead of a 500 when a `posix` or `similar_to` search value is not a valid regular expression

  A Management API list endpoint searched with `mode=posix` or `mode=similar_to` and a pattern that Postgres cannot compile, such as `(` or `[`, now responds with 400 `request.invalid_input`. Before, the database error `2201B` was not handled and the request failed with 500 `Internal server error.`

- 85e27a3: prevent organization roles and organization-scoped tokens from granting Management API access

  Organization roles are scoped to organization templates and were never meant to carry Logto Management API permissions, matching the existing guard on user roles:

  - `POST /api/organization-roles`, `POST /api/organization-roles/:id/resource-scopes`, and `PUT /api/organization-roles/:id/resource-scopes` now reject scopes belonging to the tenant's Management API resource with `422 role.management_api_scopes_not_assignable_to_organization_role` (scopes with the same name on customer-defined API resources remain assignable, and `DELETE` remains allowed).
  - OIDC scope resolution for organization roles now excludes Management API resources for both user and machine-to-machine tokens.
  - Management API authentication now rejects access tokens carrying a non-empty string `organization_id` claim with `403 auth.forbidden`. Custom JWT scripts that inject a non-empty `organization_id` string into global Management API tokens will also be rejected.

- a4b52ce: keep the query of the authorization endpoint when redirecting to the identity provider

  Authorization endpoints that already contain a query, such as the Azure AD B2C endpoint `https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?p=B2C_1_signin`, produced an authorization URL with a second `?`, so the provider did not receive `response_type` and the other parameters as expected. The generic OAuth 2.0 and OIDC social connectors and the OIDC enterprise SSO connector now add their parameters to the existing query.

- bbacc14: keep Logto running when PostgreSQL closes a connection

  Previously, the whole process exited when an idle database connection was lost, for example during a database restart, a failover, or a network reset. Logto now logs the error and opens a new connection for the next query. A database restart while Logto is connecting is now retried as well.

- b9d58a0: keep the requested language and organization when a sign-in page is reloaded

  Reloading a hosted sign-in or registration page, or returning from a social or enterprise SSO provider, dropped the `ui_locales` and `organization_id` of the authentication request, so the page switched to the default language and lost the organization branding. Both values are now kept until the next authentication request. The page is also rendered on the server in the language requested by `ui_locales`.

- 361f673: mask MFA backup codes in legacy interaction API audit logs
- 47d2e9d: apply the CAPTCHA, email blocklist and secondary sign-up identifier settings to the legacy interaction API

  - When CAPTCHA is enabled, signing in, registering and resetting a password with a password or verification code through `/api/interaction` respond with `session.captcha_required` (422). The legacy API can't carry a CAPTCHA token, so use the Experience API instead. Social and single sign-on skip CAPTCHA, as they do in the Experience API.
  - Registering with an email that the blocklist settings don't allow, or adding one during sign-in, is refused. Existing users can still sign in with the email they already have.
  - Registering without a required secondary sign-up identifier responds with `user.missing_profile` (422). The legacy API can't take secondary identifiers, except an email or phone number from a social identity, so use the Experience API instead. Single sign-on skips this check, and social registration can when the sign-in experience allows it.

- 2b29c19: tighten MFA checks in legacy interaction API sign-in

  Submitting a legacy `/api/interaction` sign-in now also responds with `session.mfa.require_mfa_verification` (403) in these cases:

  - The user's only MFA factors are email or phone verification codes, including ones from a verified primary email or phone.
  - A user with `skipMfaOnSignIn` enabled adds another MFA factor, such as backup codes, without verifying an existing one. Sign-ins that add no factor can still skip MFA.
  - The verified MFA factor is not one of the user's own factors.

  The legacy API cannot verify email or phone codes, so users with no other MFA factor must use the Experience API in these cases. `availableFactors` in the response now lists email and phone code factors too, after any other factors.

- 2043cdc: refuse legacy interaction API registration while the pre-register action is enabled

  The pre-register action runs only in the Experience API. While it is enabled, legacy `/api/interaction` registration, including single sign-on registration, now responds with `action.registration_denied` (422) and creates no user. Apps that rely on the pre-register action must register users through the Experience API.

- d9bad8b: align legacy interaction API TOTP and identifier verification with the Experience API
- 7162b4f: speed up the OpenAPI document endpoints

  `/api/swagger.json` and `/api/.well-known/{management,experience,user}.openapi.json` merged their supplement documents in quadratic time, which held up every other request served by the same instance for a second or more. They are now assembled in linear time, about 10 times faster for `/api/swagger.json`, and the returned documents are unchanged.

- 64aa623: mask authorization codes, code verifiers, device codes, and client assertions in token request audit logs

  New audit log entries for token requests show `******` for the `code`, `code_verifier`, `device_code`, and `client_assertion` parameters instead of their values. Masking of other request parameters is unchanged, and error codes stay readable.

- b4907dd: require Node.js security releases in package engines

  The minimum supported Node.js versions are now `22.24.0`, `24.24.0`, and `26.15.1` to cover the December 2026 Node.js security fixes, including CVE-2026-143945.

- a107239: allow connecting an MCP server that uses Logto in the OpenAI plugin submission dashboard

  The dashboard sends token requests without the client assertion that its client ID metadata document declares, so connecting failed with `invalid_client`. Logto now accepts these requests from the plugin clients of OpenAI (`https://chatgpt.com/oauth/{id}/client.json`) as public client requests. Requests with a client assertion are still verified, and other clients are not affected.

  This also covers refresh requests, which PKCE does not protect, so Logto now rotates the refresh token of these clients on every refresh. This exception is temporary and will be removed once OpenAI signs these requests.

- 98da635: allow password-only sign-in for email or phone identifiers that are not used in passwordless sign-up

  When sign-up does not require a password, verification code sign-in is now required only for the identifiers used to sign up. For example, you can use phone number and verification code for sign-up and sign-in while keeping email address and password as another sign-in method. Previously, saving this configuration failed with the `sign_in_experiences.code_sign_in_must_be_enabled` error.

- 35b6e6a: validate connector configurations after cleaning so configurations that would become invalid after saving are rejected
- 474f43b: preserve the refresh token when a refresh request fails resource or request validation
- a2234b2: allow callers to retry failed grant revocations with the same grant ID
- fe4db58: fix a memory leak when validating SAML responses for enterprise SSO connectors

  Each SAML response validated by an enterprise SSO SAML connector kept memory that was never released, so instances with steady SAML sign-in traffic grew until they ran out of memory. SAML responses are still validated against the SAML 2.0 XML schemas, now with a validator that releases its memory after each response.

- eeba745: fix intermittent failures when concurrent Account API requests retrieve the same expired social or enterprise SSO access token

  Logto now coordinates the refresh so the requests don’t reuse a refresh token the provider has already invalidated. When Logto returns `429`, wait for the delay in `Retry-After` before retrying.

  For social connections, if the provider rejects the refresh token (`401`), ask the user to reconnect their social account. An unreachable social provider or an unexpected response returns `502`.

- aa95849: create at most one account in a registration

  `POST /api/experience/identification` now responds with `session.identity_conflict` (409) when the current `Register` interaction has already created an account. Retrying after a failed attempt, such as `user.missing_profile`, works as before.

  **Breaking**: if your client identifies the user again after the account is created, that request now fails. To add an identifier to the new account, use `POST /api/experience/profile` before submitting. To register another account, start a new interaction with `PUT /api/experience`.

- 6b201c7: add an environment variable to delay when Logto starts accepting requests

  Set `STARTUP_DELAY_SECONDS` to the number of seconds to wait. In a rolling deployment, this lets the previous instance keep serving until traffic has settled. There is no delay by default.

- 0ade680: keep the recent logs default window when `start_time` is blank

  An empty `start_time=` was coerced to `0`, so `GET /api/hooks/:id/recent-logs` treated it as an explicit lower bound and returned the whole hook log history instead of the recent entries. A blank value is now read as not supplied, so the 48 hour default window applies again.

  `GET /api/logs` and `GET /api/hooks/:id/recent-logs` now return a 400 when a timestamp is outside the range the database can store, instead of failing with a server error. Fractional milliseconds and dates before 1970 keep working.

- Updated dependencies [86a50ad]
- Updated dependencies [a968577]
- Updated dependencies [45f5fa6]
- Updated dependencies [db0aa5c]
- Updated dependencies [d9cd487]
- Updated dependencies [b4a78ce]
- Updated dependencies [8ffe0b5]
- Updated dependencies [73aab59]
- Updated dependencies [d54e107]
- Updated dependencies [850eed1]
- Updated dependencies [1aa9a92]
- Updated dependencies [c76144d]
- Updated dependencies [c88d5ad]
- Updated dependencies [aa95849]
- Updated dependencies [afa703a]
- Updated dependencies [1d26c6b]
- Updated dependencies [2829081]
- Updated dependencies [86a50ad]
- Updated dependencies [2650751]
- Updated dependencies [85e27a3]
- Updated dependencies [bbacc14]
- Updated dependencies [b9d58a0]
- Updated dependencies [e855929]
- Updated dependencies [26ae883]
- Updated dependencies [25104ef]
- Updated dependencies [67fe972]
- Updated dependencies [b4907dd]
- Updated dependencies [26c7487]
- Updated dependencies [2ab61ec]
- Updated dependencies [3e2f845]
- Updated dependencies [5c9347b]
- Updated dependencies [6bb7857]
- Updated dependencies [e3b86dd]
- Updated dependencies [6c74eb8]
- Updated dependencies [9ad2706]
- Updated dependencies [91f09f8]
- Updated dependencies [4e9d8d2]
- Updated dependencies [c81d726]
- Updated dependencies [85b1200]
- Updated dependencies [e75bac3]
- Updated dependencies [e75bac3]
- Updated dependencies [b0728b7]
- Updated dependencies [c49bebe]
- Updated dependencies [e902853]
- Updated dependencies [7d0db86]
- Updated dependencies [a788101]
- Updated dependencies [e77d38c]
- Updated dependencies [6b201c7]
- Updated dependencies [f69629c]
- Updated dependencies [3e83a1d]
- Updated dependencies [f4cd69c]
- Updated dependencies [da29f0f]
- Updated dependencies [c78e8bd]
  - @logto/shared@3.5.0
  - @logto/console@1.45.0
  - @logto/phrases@1.35.0
  - @logto/schemas@1.48.0
  - @logto/experience@1.26.0
  - @logto/cli@1.48.0
  - @logto/account@0.10.0
  - @logto/phrases-experience@1.17.0
  - @logto/connector-kit@5.3.0

## 1.47.0

### Minor Changes

- 19e6c8f: add durable webhook delivery with up to 24 hours of retries and manual redelivery

  Once queued, deliveries survive Logto restarts. The Console shows the last 48 hours of delivery history, and you can redeliver permanently failed deliveries from the Console or the Management API. Retries and redeliveries keep the same delivery ID for deduplication.

- 0f1a97a: add cursor-based reading to the logs API

  `GET /api/logs` now supports `pagination=cursor` for audit logs, returning the next cursor in the `Next-Cursor` header. Cursor mode requires a non-future `end_time`, uses a `limit` of 500 by default with a maximum of 1000. Existing page-based requests remain compatible; parameters from the other pagination mode are rejected with `400`.

- f2caf27: support per-organization role assignments in one-time token context
- 32abb20: let users choose email and SMS 2-step verification instead of enrolling everyone with an email or phone

  A new sign-in experience setting, `mfa.verificationCodeEnrollment`, decides who counts as enrolled in the email and SMS verification code MFA factors. `Implicit` keeps the current behavior: every user with a primary email or phone is enrolled. In `Explicit` mode, email or phone counts only for users who enrolled it, so enabling these factors no longer turns on MFA for every user, and new users see the full factor list when they set up 2-step verification. Existing tenants stay in `Implicit` mode until they switch in Console > Multi-factor auth; new tenants start in `Explicit` mode.

  - Binding an email or phone as an MFA factor now stores an `EmailVerificationCode` or `PhoneVerificationCode` record in both modes. During sign-in onboarding, users can enroll the email or phone already on their account by verifying a code sent to it.
  - Users can add and remove email and SMS MFA in Account Center through the Account API. Admins can add and remove these factors through the Management API, and view and remove them in the Console.
  - The Account and Management API MFA verification lists and the custom JWT `user.mfaVerificationFactors` include the new types for users who have a record.

- 3d45eba: filter organization members by tenant-level user role

  Pass `roleId` to `GET /api/organizations/{id}/users` to list only members assigned that tenant-level user role. The filter applies before pagination and can be combined with `organizationRoleId` and `q`.

- 108dc00: support Friendly Captcha as a CAPTCHA provider

  [Friendly Captcha](https://friendlycaptcha.com) v2 is a privacy-first, GDPR-compliant CAPTCHA service based on proof-of-work without visual puzzles.

  To use it, create a v2 application and API key in the Friendly Captcha dashboard, then go to Console > Security > CAPTCHA and add Friendly Captcha with its site key and API key. The same configuration is available through the `PUT /api/captcha-provider` Management API with `type: "FriendlyCaptcha"`.

  Customers on Friendly Captcha's Advanced or Enterprise plan can set the API endpoint to EU (`apiEndpoint: "eu"`) so that both the sign-in widget and token verification use Friendly Captcha's dedicated EU endpoint.

- 70a58d3: show a friendly error page when an OIDC error can't be sent back to the app

  When a browser hits an OIDC error that can't safely be redirected back to the app, such as a `redirect_uri` that isn't registered or an unknown `client_id`, it now sees a localized page in the style of the sign-in experience instead of raw JSON. Developers can expand "Error details" to see the error response. API clients keep receiving the same JSON.

- 0567ce3: support migrating MFA factors in the post first-factor verification action

  The action result now accepts an optional `mfaVerifications` field to carry over TOTP, backup codes, and WebAuthn factors when a user is migrated just in time. Migrated factors are challenged in the same sign-in when MFA is required. A factor identical to an existing one is skipped, and a conflicting factor fails the sign-in instead of being replaced.

- 1838646: use dedicated i18n error codes for organization invitation validation errors

  Organization invitation creation and status update errors now return specific, localized codes under the `organization` namespace instead of the generic `request.invalid_input`, so clients can reliably distinguish each failure case and messages render in the user's language. HTTP status codes are unchanged.

  If your integration matches `request.invalid_input` for these responses, update it to match the new codes:

  - `POST /api/organization-invitations`
    - `organization.expires_at_in_future` (400): the value of `expiresAt` is not in the future.
    - `organization.invitee_already_member` (422): the invitee is already a member of the organization.
  - `PUT /api/organization-invitations/{id}/status`
    - `organization.invitation_status_not_changeable` (422): the invitation is no longer pending.
    - `organization.accepted_user_id_required` (422): `acceptedUserId` is missing when accepting.
    - `organization.accepted_user_email_mismatch` (422): the accepted user's primary email does not match the invitee.

- 72cc06b: add the pre-register action to allow or deny a registration before the user is created

  The new `action.preRegister` action runs a script right before Logto creates a user through the Experience API, covering verification code, username and password, first social or enterprise SSO sign-up, and one-time token registrations. The script receives the interaction's verification types, the final user profile, the application ID, and the request IP and user agent, but never the password. Returning `{ action: 'deny', message? }` stops the registration with `action.registration_denied` (422), and the Experience app shows the optional message to the end user. A script error or timeout fails the registration under the default `block` error policy and lets it continue under `allow`.

  Configure it from the Actions page in Console or with the `/api/configs/actions/action.preRegister` Management API.

- 450fa7d: add a refresh token lifetime setting for dynamic apps

  Dynamic app (client ID metadata document) clients previously always used the default 14-day refresh token lifetime, so users had to sign in again every 14 days. Set "Refresh token time to live (TTL) in days" in the dynamic app settings, from 1 to 180 days, to apply one lifetime to all dynamic app clients. Changes apply to the next token issued.

  The lifetime is now fixed from the first issuance for every dynamic app client: rotating a refresh token keeps its original expiration. Previously, dynamic app clients declaring `application_type: native` or a token endpoint authentication method other than `none` got a fresh lifetime on every refresh, up to 180 days; their users now sign in again once the configured lifetime ends.

- dfbe3d0: delete log rows older than a given timestamp through the Management API

  `DELETE /api/logs` takes an `end_time` boundary, an optional `start_time` boundary, and a `limit`. Both boundaries are unix timestamps in milliseconds with the same inclusive semantics as `GET /api/logs`; `limit` defaults to 1000 and is capped at 10000. Each call deletes at most `limit` log rows, webhook delivery logs included, and reports `hasMore`, so operators can loop it to purge a large backlog while keeping every request bounded.

- f101e4b: add a tenant setting to turn off the "Add another 2-step verification" suggestion

  When a user's only MFA factor is the email, phone number, or passkey they also sign in with, Logto suggests adding another factor during sign-up or sign-in. Turn off "Suggest adding another MFA factor" in Console > Multi-factor authentication > Policy, or set `mfa.skipAdditionalBindingSuggestion` to `true` in the sign-in experience, to never show this suggestion. Required MFA set-up, backup codes, and passkey prompts are not affected.

- f765db8: support server-side search and scope filtering on `GET /api/resources`

  `GET /api/resources` now supports standard search query parameters (`search`, `search.<field>`, `mode`, `joint`, `isCaseSensitive`) matching resource ID, name, indicator, and scope name, as well as `hasScopes` (to return only resources with at least one scope) and `excludeRoleId` (to exclude scopes already assigned to a role when filtering or attaching scopes).

- 92d3176: add a switch to SAML enterprise SSO connectors that stops syncing the email from the SAML assertion

  SAML assertions carry no email verification state, yet the email address the identity provider sent was always saved as a new user's primary email, and used to link a first-time sign-in to an existing account with that email on one of the connector's domains. Turn on "Disable email sync" in the connection settings of a SAML or Microsoft Entra ID (SAML) enterprise SSO connector, or set `disableEmailSync: true` in its `config` through the Management API, to stop both. A first-time sign-in is then never linked by email: it registers a new account without an email address, or is rejected when registration is disabled. The address is kept on the SSO identity `detail` as `unverifiedEmail`. Users already linked to the connector keep signing in to their own accounts, because they are matched by the identity provider's issuer and their NameID (or the attribute mapped to `id`), not by email. Make sure the identity provider sends a persistent NameID before turning the switch on: with a transient one, every sign-in counts as a first-time sign-in. The switch is off by default.

- 93d3f39: report self-hosted license usage and warn in Console when usage exceeds plan limits

  Self-hosted deployments with an active license evaluate usage locally, warn in Console when limits are exceeded without blocking features, and include aggregated usage counts in license refreshes unless `SELF_HOSTED_LICENSE_USAGE_REPORTING_DISABLED=1` is set on every Core instance.

- 006a765: export WebAuthn credentials from the user MFA verifications Management API

  `GET /api/users/{userId}/mfa-verifications` now accepts an `includeWebAuthnCredentials` query parameter. When it is provided with a truthy value (`true`, `1`, `yes`), each WebAuthn verification includes its stored credential: `credentialId`, `publicKey` (base64url COSE), `counter` (`signCount`), `transports`, and `rpId`. These fields are omitted by default, so existing callers get the same response. Tenants can use them to migrate passkeys on the same domain. The user binding is the path `userId`, whose UTF-8 bytes Logto registers as the WebAuthn `userHandle`. The parameter is also honored under read-only access, since a WebAuthn public key and credential ID cannot be used to sign in. The Account API response is unchanged.

### Patch Changes

- 59f7e27: record why Logto rejected an action result in the action audit log

  When a post first-factor verification or post sign-in action returns a result that Logto does not accept, such as an invalid user patch, a malformed migrated MFA factor, a changed sign-in identifier, or an identity conflict, the action audit log entry is now marked as an error and carries a `validation` field with the rejection reason. It names the failing field paths, or the index, type, and reason of the rejected MFA factor, and never includes values from the result such as secrets or backup codes. Accepted results are recorded with `validation: { outcome: 'accepted' }`.

- 815bba8: align per-organization consent scopes with organization roles for third-party and CIMD clients

  When consenting third-party applications and CIMD clients to organizations, the per-organization permission list and saved grant now include only API scopes granted by that organization's roles rather than global user roles. Authorization-stage scope resolution also evaluates personal and organization permissions per context, preventing consent loops when a scope is held only via a global role and configured only as an organization resource scope.

- 7b0d9e4: revoke built-in client grants when a session is revoked with the first-party target

  Revoking a user session with `revokeGrantsTarget=firstParty`, through the Management API or the Account API, now also revokes the grants and tokens issued to Logto's built-in clients (Account Center, Live Preview and Device Flow Preview). Previously only applications registered in the tenant were treated as first-party, so refresh tokens issued to the built-in clients stayed valid after the session was revoked.

- 06d68ff: reject nonexistent organizations when creating one-time tokens
- 1dc8501: prevent overlapping sign-out requests from invalidating each other's confirmation forms
- e553ce8: send `Cross-Origin-Opener-Policy: same-origin-allow-popups` for the Admin Console

  The Admin Console and the welcome page no longer keep an opener relationship with cross-origin windows that open them. Links and popups the console opens itself keep working, and the sign-in experience keeps its current policy, so popup-based sign-in flows are unaffected.

- e1f121e: fix S3 file uploads to buckets with ACLs disabled by supporting `isPublic: false` in storage provider configuration
- 0049b89: issue access tokens with only the API resource permissions that still exist

  When an app exchanged an authorization code or a device code for an access token for an API resource, the token could still include permissions (scopes) that had been removed from that API resource after the user granted them. Logto now issues these tokens, both opaque and JWT, with only the granted permissions that the API resource still has. If all of them have been removed, the token's `scope` is empty. The refresh token grant already behaved this way.

- a585093: reject email addresses with more than one `@`, quoted, bracketed or list syntax, or an empty domain label

  APIs that validate an email address now respond with a 400 error to values such as `a@b@c.com`, `a@b.com,c@d.com`, `"a"@b.com`, `a@[1.2.3.4]`, `a@b..com`, `a@b.com.` and addresses that contain a control character. The sign-in experience, Account Center and Console show them as invalid. A user who already has such a primary email keeps it, but it must be changed to an address Logto accepts, or removed, before the user can sign in with it on the sign-in page or before the user details can be saved in the Console.

- 51ca514: accept empty display URLs in client ID metadata documents

  Some MCP clients that use a client ID metadata document (CIMD) set the optional `client_uri`, `policy_uri`, `tos_uri`, or `logo_uri` properties to an empty string. Logto rejected these documents before the authorization flow started. Logto now treats these empty values as omitted. Non-empty invalid URLs are still rejected.

- 4885ab7: handle social identity targets that contain special characters
- 4a61174: isolate personal and organization API scopes on third-party and CIMD access tokens

  When issuing access tokens for third-party applications and CIMD clients, Logto now strictly isolates personal and organization permission contexts based on `organization_id`. Personal API tokens (without `organization_id`) only include scopes from personal global roles and personal API resource configurations, organization API tokens (with `organization_id`) only include scopes from the target organization's roles and organization API resource configurations, and token requests targeting the virtual `urn:logto:resource:organizations` resource return an empty scope without an `organization_id` claim.

  To migrate existing third-party applications or CIMD clients: pass `organization_id` to obtain organization API permissions; omit `organization_id` to obtain personal API permissions.

- c69b87e: keep a user's linked social account when another account from the same provider matches their email or phone

  Signing in with a different account from a social provider the user had already linked, matched by email or phone, used to replace the existing link and its stored provider tokens. The sign-in is now rejected with `user.social_provider_already_linked`, asking the user to sign in with the linked account or another method; for custom sign-in UIs, identification returns this 422 instead of 404 `user.identity_not_exist`. To switch to another account from the same provider, unlink the existing one first.

- 37ccbfa: make audit log filtering by user or application, and webhook recent logs and execution stats, use indexes so they stay fast for tenants with many logs

  Core queries each tenant's data as that tenant's database role under row-level security, where expressions such as `payload->>'userId'` can never be index conditions. These `logs` lookups now compare the trigger-kept `payload_user_id`, `payload_application_id` and `payload_hook_id` columns instead.

  Upgrade note: the database alteration counts `logs` rows whose lookup columns are still empty, fills them in batches of 1,000, and fails if any fillable rows remain. It reads the whole `logs` table, so on large tables it can take a while and generates write-ahead log when rows need filling. It is safe to rerun if interrupted. Rows with a `userId` over 128 characters, a `hookId` over 21 characters or an `applicationId` over 2,600 bytes are skipped and counted in the output, and none of these lookups match them.

- 46a105a: append `mfaVerificationReason` to sign-in audit logs

  `Interaction.SignIn.Submit` audit logs now record `mfaVerificationReason` to indicate why MFA verification was or was not required during sign-in.

- 9f57915: mask SAML callback assertions and submitted backup codes in audit logs
- 36b5022: keep MFA backup codes out of audit logs

  Audit log entries no longer contain MFA backup codes in plain text. New entries leave them out or mask them when written. The logs API (`GET /api/logs`, `GET /api/logs/{id}`, and `GET /api/hooks/{id}/recent-logs`) also masks them, along with other sensitive fields, in entries saved before this change.

- 8640acb: migrate the deprecated `UserControlled` MFA policy to `PromptAtSignInAndSignUp`

  Existing tenants stored with `mfa.policy: "UserControlled"` are migrated to `PromptAtSignInAndSignUp`, and new tenants are now seeded with `PromptAtSignInAndSignUp`. `PATCH /api/sign-in-exp` continues to accept `UserControlled` and normalizes it to `PromptAtSignInAndSignUp`, while `MfaPolicy.UserControlled` remains `@deprecated` in `@logto/schemas`.

- bab5464: return 400 instead of 500 when a Management API request contains a NUL character

  A NUL character (`\u0000` in a JSON body or `%00` in a query or path) in a text value, for example `GET /api/users?search=%00` or `POST /api/roles` with a `name` containing `\u0000`, made PostgreSQL reject the query with `invalid byte sequence for encoding "UTF8": 0x00` and the API responded with `500 Internal server error`. It now responds with `400 request.invalid_input`.

- 4bf6f36: limit the cost parameters of Argon2, Bcrypt and PBKDF2 password digests

  Argon2 digests must use the standard `$argon2<variant>$v=19$m=…,t=…,p=…$<salt>$<hash>` encoding, with `m` of at most 131,072 KiB, `m` times `t` of at most 1,048,576, and `p` of at most 255. Bcrypt digests must have a cost of at most 14. PBKDF2 `Legacy` expressions must have a key length of at most 64 bytes, and `iterations` times the number of digest-sized key blocks must be at most 2,000,000. `POST /api/users` rejects a digest that does not meet these requirements with a 400 error. A stored digest that does not meet them no longer verifies, so the user needs to reset the password.

- 74373b5: limit the size of client JWKS and sector identifier responses fetched by the OIDC provider

  A `jwks_uri` or `sector_identifier_uri` response larger than 64 KiB is now rejected.

- c5399e3: sign in a SAML SSO user only through the connector that linked their identity

  An enterprise SSO identity linked through a SAML connector no longer signs in through a different connector that reports the same IdP entity ID. That sign-in now fails with `user.enterprise_sso_identity_not_exists`. OIDC connectors are unchanged. If two SAML connectors in a tenant use the same IdP entity ID, each user keeps signing in through the connector they were first linked through.

- 7ba0206: count email and phone MFA factors when issuing organization tokens for organizations that require MFA

  Users whose only MFA factor is the email verification code or SMS verification code enabled in the sign-in experience were always denied organization tokens for organizations that require MFA, even after completing MFA at sign-in. Organization token issuance now uses the same MFA factors as sign-in, and the Console's tenant MFA status and list of members without MFA follow the same rule.

  This also means MFA factors that are not enabled in the sign-in experience, and backup codes that have all been used, no longer count as configured MFA. Users in an organization that requires MFA whose only MFA is such a factor (for example, a TOTP added through the Management API while TOTP is not enabled, or a factor that was later disabled) are denied organization tokens until they set up an enabled MFA factor. With the organization MFA policy set to mandatory in the sign-in experience, they are asked to do so at their next sign-in.

- 94fd102: speed up wildcard matching for redirect URIs and CORS origins

  Matching a request against wildcard redirect URIs, and checking a CORS origin against them, now takes time proportional to the combined length of the pattern and the URL, however many wildcards a pattern has. Each pattern matches the same URLs as before.

- 778f57b: keep reconnecting to Redis after an outage instead of running without the cache until restart

  Logto stopped retrying after about 10 seconds without Redis, and a Redis Cluster connection never reconnected after a node connection dropped. Either way, Logto ran without the cache, and cache invalidations failed until the process restarted. Logto now retries with a delay capped at 5 seconds for as long as Redis is unavailable. Startup waits at most 5 seconds for Redis, then continues without the cache and connects once Redis is reachable.

- 805da84: prevent users who are required to use MFA from turning off MFA verification on sign-in

  Users who are required to use MFA by an admin or by an organization that requires MFA are now always asked for MFA verification on sign-in, even if they previously turned off 2-step verification. The Account Center hides the 2-step verification toggle for these users, and `GET /api/my-account/mfa-settings` returns a new `required` field that indicates whether MFA verification on sign-in is required for the user.

- 268be66: reject API resource indicators that are not valid URIs in `POST /api/resources`

  The Management API accepted any string as the indicator of a new API resource, for example `not a uri`, and saved it. The Console already requires a valid URI, and OIDC rejects authorization requests for a resource indicator that is not an absolute URI, so a resource created this way could never be requested. The API now responds with `400 guard.invalid_input` instead.

- 34eb1cd: restrict the built-in device-demo-app client to non-admin tenants and basic OIDC scopes

  The built-in `device-demo-app` client is no longer available on the admin tenant, and the OSS admin tenant no longer resolves the built-in `demo-app` client. On user tenants, `device-demo-app` is treated as a third-party client restricted to basic OIDC scopes (`openid`, `offline_access`, `profile`, `email`), cannot request API resources or inherit the tenant default resource, cannot invoke first-party Account or Verification APIs, and always prompts for explicit user consent instead of auto-consenting or reusing prior session grants.

- 08b8a0e: emit one `AttributeValue` per item for multi-valued SAML attributes

  A mapped claim that holds an array, such as `roles` or `organizations`, was written into the SAML assertion as one JSON-encoded string (`["Development","Employees"]`). Service providers expect one `saml:AttributeValue` element per value, as the SAML core specification describes, so role-based rules on the SP side could not match. Each item is now emitted as its own `AttributeValue`.

  Object items, such as those of `organization_data` and `sso_identities`, stay JSON-encoded, one per `AttributeValue`.

  This changes the assertion shape for existing integrations. A service provider that parses the JSON-encoded string of an array claim now receives one `AttributeValue` per item and should read them as a list, and an empty array yields the attribute without a value instead of `[]`.

- 4b6b3c6: limit the size of SAML authentication requests sent to SAML applications

  `GET` and `POST /api/saml/:id/authn` now reject a `SAMLRequest` whose decoded XML is larger than 16 KiB, has more than 128 elements or 256 attributes, or has an attribute without a value, with a 400 `application.saml.invalid_saml_request` error.

- 2566695: make token revocation, session and grant listing, and the sign-in interaction and device code lookups use indexes so they stay fast for tenants with many tokens

  Core queries each tenant's data as that tenant's database role under row-level security, where expressions such as `payload->>'accountId'` can never be index conditions. These `oidc_model_instances` lookups now compare the trigger-kept `payload_grant_id`, `payload_account_id`, `payload_uid` and `payload_user_code` columns instead.

  Upgrade note: the database alteration counts unexpired `oidc_model_instances` rows whose lookup columns are still empty, fills them in batches of 1,000, and fails if any remain, so the new lookups never run against unfilled rows. It reads every unexpired row once, so on large tables it can take a while and generates write-ahead log when rows need filling. It is safe to rerun if interrupted. Rows with a key longer than 128 characters are skipped and listed in the output.

- 880bf80: limit the length of passwords verified against `sha256-crypt` and `sha512-crypt` legacy password digests

  A password longer than 1,024 bytes (UTF-8) never matches these digests, so verifying it fails as with a wrong password.

- 1d64689: sign the user out again when lifting a suspension
- d7dc627: let users sign in again when their browser session belongs to a deleted account

  Users no longer need to clear their browser cookies to sign in again. Deleting an account also revokes its authorization grants alongside its sessions and tokens.

- 426f4dc: count every attempt at a verification code toward its retry limit, and accept a correct code from at most one request

  An attempt after the limit is reached gets `verification_code.exceed_max_try`, and any other request that presents a code already used gets `verification_code.not_found`.

- 344eec2: enforce consented and enabled organization scopes on third-party organization tokens

  When a registered third-party application exchanges a refresh token for an organization token, Logto now intersects the user's organization role scopes with both the application's currently enabled organization scopes and the organization scopes consented in the grant. Organization scopes that are not enabled on the application, removed after consent, or only present in the refresh token via a same-named API resource or OIDC scope are no longer issued in organization tokens.

- 9b4106d: link enterprise SSO sign-ins to existing accounts by email only on the connector's email domains

  Upgrade note: an enterprise SSO sign-in is linked automatically to an existing account with the same email only when the email's domain is listed in the connector's "Enterprise email domains", so list every email domain the connector serves.

- 941e67c: make email and username sign-in lookups, uniqueness checks and the username case-conflict report use indexes so they stay fast for tenants with many users

  Core queries each tenant's data as that tenant's database role under row-level security, where expressions such as `lower(primary_email)` can never be index conditions. These `users` lookups now compare the trigger-kept `primary_email_lower` and `username_lower` columns instead.

  Upgrade note: the database alteration counts users whose lower-cased email or username column is missing or out of date, fills them in batches of 1,000, and fails if any remain, so no user is left unable to sign in by email or username. Filling a user also updates its `updated_at`. It reads the whole `users` table, so on large tables it can take a while. It is safe to rerun if interrupted. Users whose lower-cased email or username is longer than 384 characters are skipped and counted in the output.

- Updated dependencies [59f7e27]
- Updated dependencies [e1f121e]
- Updated dependencies [faf9161]
- Updated dependencies [02549b2]
- Updated dependencies [f2caf27]
- Updated dependencies [a585093]
- Updated dependencies [94fd102]
- Updated dependencies [32abb20]
- Updated dependencies [088a3cd]
- Updated dependencies [108dc00]
- Updated dependencies [70a58d3]
- Updated dependencies [e76847b]
- Updated dependencies [c69b87e]
- Updated dependencies [37ccbfa]
- Updated dependencies [0567ce3]
- Updated dependencies [8640acb]
- Updated dependencies [1838646]
- Updated dependencies [f29728e]
- Updated dependencies [72cc06b]
- Updated dependencies [716cf22]
- Updated dependencies [450fa7d]
- Updated dependencies [fba39b9]
- Updated dependencies [dfbe3d0]
- Updated dependencies [f101e4b]
- Updated dependencies [7df1f0e]
- Updated dependencies [0befe5e]
- Updated dependencies [805da84]
- Updated dependencies [92d3176]
- Updated dependencies [93d3f39]
- Updated dependencies [2566695]
- Updated dependencies [716cf22]
- Updated dependencies [9d694fd]
- Updated dependencies [897bc2c]
- Updated dependencies [941e67c]
- Updated dependencies [34d5ffc]
  - @logto/schemas@1.47.0
  - @logto/experience@1.25.0
  - @logto/console@1.44.0
  - @logto/core-kit@2.15.0
  - @logto/account@0.9.0
  - @logto/phrases@1.34.0
  - @logto/cli@1.47.0

## 1.46.0

### Minor Changes

- 48b7f01: return an `access_denied` OAuth error when a user cancels consent or a direct sign-in fails

  Cancelling the built-in consent page now finishes the interaction with `access_denied` and sends the user back to the client application with the original `state` and `iss`, instead of redirecting to the client without the OAuth context. A failed direct sign-in returns to the client the same way instead of falling back to the hosted sign-in page.

  Custom experiences can finish the current interaction with the same error through the new `POST /api/experience/abort` endpoint, optionally with a `reason` that becomes `error_description`. `GET /api/experience/interaction/direct-sign-in` returns the `direct_sign_in` value of the current authorization request, so a custom experience can tell a direct sign-in apart from a hosted one before the interaction is initialized.

- c738bda: add a Cross-Origin-Opener-Policy setting for Bring your UI sign-in pages

  Tenants with Bring your UI can choose `same-origin-allow-popups` or `same-origin` under Sign-in experience > Branding > Bring your UI, or set `crossOriginOpenerPolicy` with the sign-in experience Management API. The header is sent on the hosted sign-in pages while custom UI assets are served. The default, `unsafe-none`, sends no header, so apps that open the sign-in page in a popup keep working.

- e8c954a: create self-service personal access tokens in Account Center

  Users can create, rename, and revoke personal access tokens on the Security page of Account Center when the tenant enables the personal access token field. Each token is shown only once at creation and expires within 365 days. The same operations are available through the Account API under `/api/my-account/personal-access-tokens`.

- 22967f6: add the `confirm_redirect_policy` sign-in parameter to show a "Continue" page before returning to the app

  On iOS, `ASWebAuthenticationSession` closes as soon as it sees the app callback URL, so the system "Save Password" prompt is dismissed right after the user signs in with a password. Pass `confirm_redirect_policy=password` in the authorization request to show a "Return to the app" page after the user entered a password in the sign-in experience (password sign-in, password registration, setting a password, or a step-up password verification). The page returns to the app only when the user selects "Continue".

  Omit the parameter to keep redirecting back to the app right away. Third-party applications ignore it, because they usually show a consent page that already holds the session open.

- 4c2822c: support GeeTest as a CAPTCHA provider

  [GeeTest](https://www.geetest.com) CAPTCHA v4 adds an adaptive CAPTCHA service with localized challenges, which suits sign-in experiences targeting mainland China where Google reCAPTCHA is often unreachable.

  To use it, create a CAPTCHA v4 event in the GeeTest dashboard, then go to Console > Security > CAPTCHA and add GeeTest with its CAPTCHA ID and CAPTCHA key. The same configuration is available through the `PUT /api/captcha-provider` Management API with `type: "Geetest"`.

  While GeeTest is the CAPTCHA provider, the sign-in page's Content Security Policy allows GeeTest's SDK, API, and static hosts, which the widget loads the challenge from.

- 7945f99: support search users by exact custom data in the Management API

  `GET /api/users` now accepts a repeatable `customData` query parameter that matches users whose custom data contains the given JSON object, for example `customData={"customId":114514}`. Repeated values are combined with OR, and the condition is combined with other user filters using AND.

- f8ea006: add `hasPassword` to the members of an organization (`GET /api/organizations/:id/users`)

  Each organization member now includes whether they have a password set, matching the user list and user detail responses.

- 9834fce: filter organizations by just-in-time provisioning email domain

  `GET /api/organizations` accepts a new `jitEmailDomain` query parameter that returns, with pagination, the organizations that have this email domain for just-in-time provisioning, that is the organizations a user with this email domain would be provisioned into. It lets an integration find the organization of a domain, or check that a domain is not already used by another organization, without listing the email domains of every organization. It combines with `q` and the pagination like the other filters.

- fa062b6: add static attributes to SAML application assertions

  SAML applications can define fixed attribute name-value pairs with the `staticAttributes` field of the `POST /api/saml-applications` and `PATCH /api/saml-applications/{id}` Management APIs. They are added to every assertion alongside the mapped user attributes, for service providers that require constant values such as an account or site ID.

  Attribute names may contain letters, digits, and `_.:/#@-`. They must not conflict with each other or with the user attribute names in the assertion, including names that differ only in case or separators, such as `site_id` and `siteId`.

- d62fd36: add `sha256-crypt` and `sha512-crypt` legacy password hash support

  Users can now be imported with SHA-crypt hashes (`$5$` and `$6$`, as used by Linux, passlib, PHP, and others) by setting the password algorithm to `Legacy` and passing the complete stored crypt string in the password digest.

- c4af1c8: add a `deliveryId` to every webhook payload

  Every webhook payload now carries a `deliveryId`: unique per hook and event, kept across the retries of the same request, so a receiver can process each delivery exactly once without hashing the body. The same value is the id of the audit log entry that records the delivery, so a `deliveryId` reported by a receiver can be opened from the webhook's recent requests in the Console or fetched with `GET /api/logs/:id`. The payload of the "test webhook" action carries one too.

- d65a8dc: support OIDC step-up authentication for Account Center and developer applications

  Clients can request `acr_values` and `max_age` and receive `acr`, `amr`, and `auth_time` in ID tokens, access tokens, and introspection responses. The built-in Account Center now authorizes sensitive Account API operations with a fresh first-party `urn:logto:acr:1fa` access token instead of a separate verification record, and the legacy permission-verification runtime is removed.

- 2caaf0a: add an unlock action on the user details page to clear sign-in and security verification
  lockouts

  The action clears lockouts keyed on the user ID, primary email, primary phone, and username,
  so an admin can unlock a user without knowing which identifier triggered the lockout.

- 4dc1d1b: allow admins to require individual users to set up MFA, preventing those users from skipping the setup flow

  Set `mfa.required` to `true` through the Management API, or turn on "Require MFA setup" on the user details page in Console. The user must bind MFA on their next sign-in and cannot skip it, regardless of the organization-level MFA policy.

### Patch Changes

- a7a0af9: respond 502 `connector.social_provider_unreachable` when the social provider cannot be reached

  A social sign-in whose token exchange or user-info request failed at the transport level (timeout, connection reset, DNS failure) ended with a 500 "Internal server error.", indistinguishable from a bug in Logto. The social library now relays such a failure as a 502 that carries the network code and the connector id, whichever HTTP client the connector uses (`got` or `ky`), so a caller can tell a provider outage from a Logto error and the end user gets a translated message instead of a generic one. The request's method and URL are written to the server log.

- ae8412d: warn once when a `/console` request reaches the default tenant because the request origin does not match any configured admin endpoint, asking operators to check the Console URL and `ADMIN_ENDPOINT`
- f350b05: stop validating a social connector form post callback after 100 invalid fields

  `POST /callback/:connectorId` and `POST /account/callback/social/:connectorId` now reject an invalid body after checking at most 100 invalid fields, instead of checking every field first. The error response is unchanged.

- 5ca1ec8: fix users bypassing required MFA verification when tenant-wide MFA is optional

  User-level and organization-level MFA requirements now take precedence over account settings that disable MFA or skip it at sign-in in optional mode. Previously, an existing email address could satisfy the MFA setup requirement when email MFA was enabled, while the account's settings allowed email-and-password sign-in without the required email verification step. Adaptive MFA continues to follow its risk-based verification decision.

- 3df75b5: answer `connector.authorization_failed` when the user declines the social provider's authorization

  A user who declines the consent screen or cancels at the social provider used to get a generic `connector.general` error whose message was the raw callback parameters, for most social connectors.

  The callback is now checked before the connector runs, on every social sign-in, verification and account linking path: when it carries `error=access_denied` (OAuth 2.0 / OpenID Connect), `user_cancelled_authorize` (Sign in with Apple, LinkedIn) or `user_cancelled_login` (LinkedIn), the request is answered with a 401 `connector.authorization_failed` that carries the provider's `error` and `error_description`. Other provider error codes keep reaching the connector, which surfaces the provider's description as before.

- c83aa00: require a first-party application for Account API third-party token retrieval

  The three Account API endpoints that return or refresh a stored social / enterprise SSO provider token now require a first-party application, matching the first-party only policy the other account routes already enforce:

  - `GET /my-account/identities/:target/access-token`
  - `GET /my-account/sso-identities/:connectorId/access-token`
  - `PUT /my-account/identities/:target/access-token`

  These routes were missed when the policy was applied to account mutations, and again when it was extended to account reads that need recent authentication. A stored provider token is a bearer credential for the upstream provider rather than a profile attribute, so it belongs inside that boundary: the `identities` scope tells an application it may read the user's identity details, and the end user consents to "Your social identities" — neither grants custody of a live provider credential.

  Third-party applications now receive `403 auth.third_party_application_forbidden` from these three endpoints. First-party applications are unaffected, including Account Center and Console. If an integration retrieves stored provider tokens today, use a first-party application to obtain the access token.

- 71e8285: nest the social user info under `userInfo` in the `Interaction.SignIn.Identifier.Social.Submit` audit log of the deprecated interaction API

  This only affects social sign-in through the deprecated `/api/interaction` endpoints; the current experience API (`/api/experience`) is unchanged. The change is precautionary: connector profile fields were spread at the top level of that log's payload, so a connector that returns its own `userId` (for example Feishu's employee user ID) could replace the Logto user ID on that entry. Queries that read this entry's profile fields need to read them from `payload.userInfo` instead.

- d89e507: support Node.js 26

  Logto and the published packages now declare support for Node.js 22, 24 and 26. The minimum supported versions are 22.23.4, 24.22.1 and 26.12.1, which include the October 2026 Node.js security fixes.

- b96dca7: retry the database connection at startup when the host name cannot be resolved

  Core now retries the database connection at startup when the host name cannot be resolved (`ENOTFOUND`, `EAI_AGAIN`), instead of exiting immediately. The CLI database commands (`db seed`, `db alteration deploy`…) now retry transient connection errors the same way core does, DNS failures included: they usually run right before `npm start` in the same container and used to exit on the first failed attempt.

- 0fd85d0: list at most 100 issues in request validation errors

  A `guard.invalid_input` error response now lists only the first 100 validation issues instead of every issue in an oversized invalid payload.

- 0c6f91d: accept an authorization code, device code, pushed authorization request or one-time token from at most one request

  Every other request that presents one gets the error a reused one returns: `invalid_grant` for a code, `invalid_request_uri` for a pushed authorization request, and `one_time_token.token_consumed` for a one-time token. Refresh tokens keep their reuse window.

- 79a5aba: block MFA factor enrollment and related prompts on sign-ins that skipped MFA verification

  A sign-in that skips MFA verification, for example when Adaptive MFA does not trigger or a trusted device satisfies the policy, no longer shows the additional MFA, passkey or backup-code prompts or allows enrolling a new factor. Registration, pure step-up, and accounts with no stored factor and no primary email or phone that the configured email or phone MFA could use keep their existing behavior. A passkey, social, or SSO verification is only accepted for the account it identified.

- 187d20f: stop exposing the request of a failed outbound `got` request in error responses, audit logs, error logs and telemetry

  `got` keeps the full request options on its `RequestError` as an enumerable property: the form body of a social connector's token exchange (`code=…&client_id=…&client_secret=…`), the `Authorization` header or basic-auth password of an email connector, the query string of the connectors that exchange their code through it. Several connectors wrap such an error as the `data` of a `ConnectorError`, so a single network timeout towards the provider used to put the connector's secret in the error logs, in Application Insights, in the audit log entry of the request, and — through the `connector.general` response the connector error handler builds from it — in the body returned to the end user's browser.

  The error handlers now reduce such an error, and the `ConnectorError` / `RequestError` that wrap it, to its name, code and message (plus method and URL, origin and pathname only, in the server log) before logging, exporting or returning it.

- c9d9099: fix SAML assertion attributes sent as unfilled placeholders for some mapped attribute names

  SAML applications sent the literal `{attr…}` placeholder instead of the user's value for some mapped attribute names, such as `o365role` or `tenant1id`. These attributes now carry the mapped value.

- cec1c1a: fix manual unlock not clearing active security verification lockouts

  Sentinel activity deletion now also removes active blocked decisions older than one hour, so manually unlocking a user works when the lockout duration exceeds 60 minutes. The manual unlock dialog and API documentation now mention user IDs and security verification lockouts.

- 786d5e1: add a sign-in experience setting to control whether sso connector branding is exposed before the email domain matches
- 214a5b7: prevent sso connector configuration from being returned in sign-in error responses
- 03df320: check the audience of SAML enterprise SSO assertions against the connector's SP entity ID

  A SAML enterprise SSO connector now accepts an assertion only when one of the assertion's `Audience` values exactly matches the connector's Audience URI (SP Entity ID) on the domain that receives the response or on the tenant's default domain. If SAML sign-in fails with "SAML assertion audience does not match the SP entity ID" after upgrading, set the audience at your identity provider to the Audience URI (SP Entity ID) shown in the connector's settings.

- 09d778a: reject unknown `customClientMetadata` keys on the application APIs

  `POST /api/applications` and `PATCH /api/applications/:id` used to accept any key under `customClientMetadata` and silently drop the ones they did not know, so a typo such as `refreshTokenTtlInDay` was answered 200 while the setting was never applied. An unknown key is now rejected with a 400 `guard.invalid_input` error whose `data` lists the key. Existing applications are not affected.

- 1b4aee2: reject account API reads that need recent authentication from third-party applications

  Reading backup codes, sessions, grants, and trusted devices now requires a first-party application, matching the first-party only policy that the account mutations already enforce.

- 792197d: keep repeated query parameters in pagination `Link` headers

  Management API list endpoints, such as `GET /api/applications?types=SPA&types=Traditional&page=1`, now return `first`, `prev`, `next` and `last` links that keep every value of a repeated query parameter, instead of joining them into a single comma-separated value that changes the results of the linked page.

- 3287cdd: reject SAML authentication requests whose XML is not well-formed

  `GET` and `POST /api/saml/:id/authn` now reject a SAML request whose XML is not well-formed, such as one with an unescaped `&` or a mismatched end tag, with a 400 `application.saml.invalid_saml_request` error. The audit log entry of such a request records the format error under `samlRequestError` (`category: "xml_format"`, the error code, line, column and message). A request that cannot be decoded or parsed also gets this 400 error instead of a 500 when the application does not require signed authentication requests.

- d11ebd8: accept `scope` values with extra spaces in OAuth requests

  Some clients, such as OpenAI Codex, refresh tokens with a `scope` value that has a leading space (for example, `" offline_access"`). Logto rejected these requests with `invalid_scope`, so users had to sign in again each time the access token expired. Logto now ignores the empty scope values that leading, trailing, or repeated spaces produce. A `scope` made only of spaces counts as omitted, so a refresh token request keeps the refresh token's original scope.

- 57d44a2: count only the matching one-time tokens when listing them with a filter

  `GET /api/one-time-tokens` reported the tenant's full one-time token count in the `Total-Number` header even when the request filtered by `email` or `status`. A client paginating a filtered list saw a total that did not describe its results and worked through pages that were never there. The header now counts only the tokens that match the filter.

- Updated dependencies [249bfda]
- Updated dependencies [48b7f01]
- Updated dependencies [a7a0af9]
- Updated dependencies [aadf40c]
- Updated dependencies [c738bda]
- Updated dependencies [e8c954a]
- Updated dependencies [22967f6]
- Updated dependencies [800eb13]
- Updated dependencies [4c2822c]
- Updated dependencies [f8ea006]
- Updated dependencies [d89e507]
- Updated dependencies [f0217e4]
- Updated dependencies [b96dca7]
- Updated dependencies [713f77a]
- Updated dependencies [9193c59]
- Updated dependencies [bdd4d5a]
- Updated dependencies [fa062b6]
- Updated dependencies [cec1c1a]
- Updated dependencies [9d7d323]
- Updated dependencies [664e6ac]
- Updated dependencies [c4af1c8]
- Updated dependencies [09d778a]
- Updated dependencies [d65a8dc]
- Updated dependencies [ac32be2]
- Updated dependencies [05678f9]
- Updated dependencies [4dc1d1b]
  - @logto/account@0.8.0
  - @logto/phrases@1.33.0
  - @logto/experience@1.24.0
  - @logto/console@1.43.0
  - @logto/schemas@1.46.0
  - @logto/phrases-experience@1.16.0
  - @logto/connector-kit@5.2.0
  - @logto/cli@1.46.0
  - @logto/core-kit@2.14.0

## 1.45.0

### Minor Changes

- 861d5d7: support license-based entitlements for self-hosted deployments

  Install and replace a license in Console under Tenant settings → License or through the Management API. View its plan, environment, expiration, and refresh status, with weekly refresh and a 30-day grace period before returning to OSS defaults.

  View self-hosted licenses and retrieve production and non-production keys from your account in Logto Cloud Console, without creating a Cloud tenant.

  Licensed deployments can hide Logto branding, upload a custom sign-in UI using their own storage, customize its CSP, increase the SAML application limit, require Console MFA, and invite Console members.

### Patch Changes

- a67d190: fix Console permission pickers timing out on tenants with many Management API resources

  `GET /api/resources` now accepts an `excludeManagementApis` query parameter that filters out Logto Management API resources in the database. The Console permission pickers for third-party apps, dynamic apps, organization roles, and user roles use it instead of loading every resource and filtering in the browser.

- b3ebc8d: speed up `GET /api/resources?includeScopes=true`

  Matching scopes to their API resources no longer slows down quadratically with the number of resources, and the request no longer fails when a tenant has more than 65,535 API resources.

- Updated dependencies [a67d190]
- Updated dependencies [861d5d7]
  - @logto/console@1.42.0
  - @logto/cli@1.45.0
  - @logto/schemas@1.45.0

## 1.44.0

### Minor Changes

- 655317e: support Cap as a self-hosted CAPTCHA provider

  [Cap](https://capjs.js.org) is an open-source, self-hosted proof-of-work CAPTCHA. It needs no third-party service, so bot protection keeps working in regions where Cloudflare Turnstile and Google reCAPTCHA are unreachable or unreliable.

  To use it, deploy a publicly reachable [Cap Standalone](https://capjs.js.org/guide/standalone/) instance, create a site key, then go to Console > Security > CAPTCHA and add Cap with the instance endpoint, site key, and secret key. The same configuration is available through the `PUT /api/captcha-provider` Management API with `type: "Cap"`.

  While Cap is the CAPTCHA provider, the sign-in page's Content Security Policy allows the Cap instance and dynamic JavaScript evaluation, which Cap's bot-detection (instrumentation) challenge requires.

- 0f1af96: support custom user ID when creating a user via the Management API

  This capability is available in Logto Open Source only and is not supported in Logto Cloud.

  `POST /api/users` now accepts an optional `id` (up to 128 characters of letters, numbers, and `_ - . @ : + = |`). This lets you preserve existing user IDs, such as `auth0|abc123` or UUIDs, when migrating users from another identity provider. If the ID is already taken, the request fails with `user.id_already_in_use`.

- 9af3b69: allow user IDs up to 128 characters

  `users.id` and every column referencing it were limited to 12 or 21 characters. They now accept up to 128 characters, so users migrated from another identity provider can keep their original IDs.

- c8d00ee: support looking up users by external identity in the Management API

  `GET /api/users` now accepts `identityType`, `identityProvider`, and `identityId` query parameters for exact user lookup. Use `identityType=social` with a connector target (such as `dingtalk`), or `identityType=sso` with an enterprise SSO issuer, together with the user identifier issued by the external provider. The identity filter is combined with other search filters using AND logic

- 022317f: add a client compatibility setting so dynamic app clients such as ChatGPT and Codex can receive refresh tokens

  These clients request `offline_access` without `prompt=consent`, so they don't receive a refresh token and users have to sign in again whenever the access token expires. Turn on "Add consent prompt for offline access" under Client compatibility in the dynamic app settings, and Logto adds the consent prompt to these requests. The setting is experimental and off by default, and audit logs show the added `consent` in `prompt`.

- 5bd627f: add a configurable score threshold for reCAPTCHA Enterprise so admins can control how strict CAPTCHA verification is
- 3f9fd15: add authentication policies for SAML applications

  SAML applications force fresh authentication by default, as before. To let a SAML application reuse an existing Logto session, turn off "Always force authentication" in the application settings, or set `authnRequestConfig.forceAuthn` to `false` using the SAML application Management API. The service provider can still require fresh authentication for a single sign-in with `ForceAuthn="true"` (SAML 2.0 core, section 3.4.1).

  SAML assertions report the actual authentication time.

  To require signed authentication requests, set `authnRequestConfig.requireSignedAuthnRequests` to `true` and provide the service provider’s PEM-encoded RSA X.509 certificate in `authnRequestConfig.signingCertificate`. Both HTTP-POST and HTTP-Redirect signatures are verified. Unsigned requests remain accepted by default.

- c5bd438: add MFA trusted devices with configurable policies and device management

  Configure tenant-wide trusted-device policies and organization-level restrictions. After completing MFA, users can choose whether to trust their device on a dedicated page at the end of sign-in or sign-up, then skip repeated MFA on that browser. Manage trusted devices through Console, Account Center, the Management API, and the Account API, and subscribe to device lifecycle webhooks.

- 0429b3a: support the `theme` authentication parameter to control the sign-in experience theme

  Pass `theme=light` or `theme=dark` as an extra authentication parameter to render the sign-in experience in that theme instead of following the end-user's OS setting, so applications with their own light / dark toggle can keep Logto in sync. The override lasts for the whole authentication flow, including page reloads, social / SSO callbacks, and the consent page. It is ignored when dark mode is disabled in the sign-in experience settings, and unsupported values are ignored.

### Patch Changes

- 7d54310: use a supported base language for API error messages when the requested regional language is unavailable
- 3da75ce: support a trailing slash in the issuer of OIDC enterprise SSO connectors

  The discovery path is now joined onto the connector's `Issuer`, so `https://idp.example.com/` and `https://idp.example.com` both resolve to `https://idp.example.com/.well-known/openid-configuration`. The stored issuer value stays exactly as configured, so existing SSO identities keep resolving.

  Failed outbound requests made by an OIDC SSO connector now report a concise reason: the error message, or the status code alongside the response body for an HTTP failure.

- Updated dependencies [655317e]
- Updated dependencies [0f1af96]
- Updated dependencies [9af3b69]
- Updated dependencies [e11805c]
- Updated dependencies [022317f]
- Updated dependencies [5bd627f]
- Updated dependencies [979e37c]
- Updated dependencies [3f9fd15]
- Updated dependencies [8ee61e3]
- Updated dependencies [a2d6e83]
- Updated dependencies [c5bd438]
- Updated dependencies [0429b3a]
  - @logto/schemas@1.44.0
  - @logto/console@1.41.0
  - @logto/experience@1.23.0
  - @logto/phrases@1.32.0
  - @logto/cli@1.44.0
  - @logto/account@0.7.0

## 1.43.0

### Minor Changes

- b64d46d495: unify social callback URI between Sign-in Experience and Account Center
- 8b2aaab9b0: add dynamic app support (OAuth Client ID Metadata Documents)

  The dynamic app lets compatible public clients, such as MCP clients, connect to your tenant without registering an application. Following the OAuth Client ID Metadata Documents (CIMD) draft, such a client presents a public HTTPS URL as its `client_id`, and Logto fetches the client metadata from that URL.

  Enable it from the dynamic app card in the third-party app section on the create application page in Console. The switch is tenant-level and off by default, and requires the OIDC provider SSRF protection to be active. Control what dynamic app clients can request with the permission settings on the dynamic app page.

- 28885b42d5: add optional signed SAML authentication requests for enterprise SSO connectors

  Enterprise SSO SAML connectors can now sign the SAML authentication request (AuthnRequest) sent to the identity provider. Generate a service-provider signing key on the connector, download its certificate and register it at the identity provider, then enable "Sign authentication request". RSA-SHA256 (default) and RSA-SHA512 are supported, and staged keys allow graceful, zero-downtime certificate rotation. Identity-provider metadata advertising `WantAuthnRequestsSigned` no longer breaks SAML sign-in when signing is disabled.

- 860188898f: run Custom JWT and Actions scripts on the consolidated script runtime

  Self-hosted deployments execute Custom JWT and Actions scripts on a pooled worker-thread runner with a 5-second wall-clock deadline and a 128 MB memory budget, so a runaway or never-settling async script fails instead of hanging token issuance. Script return values must be JSON-serializable.

- e516f6eaba: block third-party applications from mutating account data through the Account API and Verification API

  The Account API is the user managing their own account at the identity provider, and was built for the first-party Account Center.

  Third-party applications now receive `403 auth.third_party_application_forbidden` when they try to change account data. First-party applications are unaffected, including Account Center and Console.

  The check fails closed: a client identifier that no longer resolves to an application is treated as third-party. Two cases follow from that. A client identifier document (CIMD) client identifier is a URL and never names a registered application, so CIMD clients are blocked from these routes. An application that has been deleted while its access tokens are still live is blocked as well, because the token keeps authenticating after the application row is gone.

  No read route gained a guard. Three reads do become unreachable for third-party applications as a side effect, because they require a verified user-permission verification record and the routes that mint one are now guarded:

  - `GET /api/my-account/grants`
  - `GET /api/my-account/sessions`
  - `GET /api/my-account/mfa-verifications/backup-codes`

  For a third-party application these now return `401 verification_record.permission_denied` whenever Account Center is enabled, and the existing `400 account_center.not_enabled` when it is not. Every other read is unchanged.

### Patch Changes

- 43999c7189: fix consent submission granting user scopes that were removed while the consent screen was open
- f0d369f377: drop deleted profile fields from account center and sign-up configs on save

  When a custom profile field is removed from Collect user profile, saving Account Center (or sign-up) settings no longer fails with `custom_profile_fields.entity_not_exists_with_names`. Stale field references are ignored on save, and deleted fields remain removable in the Console editor even when their permission control is Off.

- 7bf7131d7b: key identifier lockout on the normalized identifier

  The identifier lockout counter is now keyed on the same form of the identifier that the user lookup matches on, so a single account maps to a single lockout bucket however the identifier was spelled in the request. Previously the counter keyed on the value exactly as submitted while the lookup normalized before matching, which let the two disagree and weakened the configured `maxAttempts` policy.

  Emails are lower-cased and phone numbers canonicalized, matching their lookups. Usernames fold case only when the tenant's username policy is case-insensitive: under the default case-sensitive policy `Alice` and `alice` are different accounts and keep separate buckets, so attempts against one cannot lock out the other.

  Manual unlock (`POST /sentinel-activities/delete`) also clears the other spellings of the submitted identifier, so unblocking works when an admin types an address in a different case. Case is only folded where both spellings must be the same account — always for an email address, and otherwise only when the tenant's username policy is case-insensitive — so an unlock can never reach a different account. Identifiers that are keyed verbatim still have to be submitted as they were typed.

  Note for operators upgrading: lockouts are re-keyed by this change, so an active lockout recorded under a non-canonical spelling stops applying once deployed. Affected users are unblocked early, at most one `lockoutDuration` ahead of schedule; no user becomes more locked out than before, and failure counters older than an hour are already outside the counting window.

- 3e609e9a71: fix revoking a user's third-party app authorization also signing the user out of that browser session

  Revoking now only invalidates the revoked app's tokens and requires it to go through consent again on the next sign-in. The browser's single sign-on session stays intact.

- 42222f07a4: honor Accept-Language quality values written with whitespace before `q=`

  RFC 7231 allows optional whitespace around the quality parameter, so `Accept-Language: en; q=0.7, pl; q=0.9` is a valid way to ask for Polish ahead of English. Logto discarded the weight whenever that whitespace was present and fell back to header order, serving the sign-in experience and the emails it sends in the wrong language. A non-numeric quality value such as `q=high` now falls back to the default weight instead of producing `NaN`.

- 28c3c9283e: treat Gmail address aliases as the same address in custom email allowlist and blocklist rules

  The matcher treats gmail.com and googlemail.com as equivalent and ignores local-part dots. The Console now shows custom email rule examples and Gmail matching behavior in the field descriptions, with shorter input placeholders.

- 6dd496bd2e: fix OIDC scope error messages showing a raw placeholder instead of the rejected scope

  The `invalid_scope` and `insufficient_scope` messages rendered the literal `{{error_description}}` and `{{scope}}` text because the error handler never passed the values in. They now name the scope that was rejected, so an end user who hits a stale scope on the consent page no longer sees a placeholder in the error toast.

- f5289eb78b: fix a 500 error when assigning an empty list of scopes or roles

  Management API endpoints that assign relations, such as `POST /applications/:applicationId/user-consent-scopes` and `POST /organizations/:id/users/:userId/roles`, now accept an empty array and make no changes, instead of responding with a 500 error.

- 7692f43b07: require token exchange subject tokens to come from a first-party application

  Token exchange does not inherit the subject token's audience or scopes — the issued token carries the receiver's authorization for the user, which for a first-party receiver means every scope the user's roles grant. The subject token's issuing client was previously discarded, so an access token held by a third-party application could be presented to any token-exchange-enabled client and converted into the user's full first-party authorization, turning a narrowly consented credential into a much broader one.

  The subject token must now have been issued to a first-party application, on both the opaque and the JWT path. Third-party applications are already barred from enabling token exchange as the receiver; this closes the same boundary on the subject side. A subject token whose issuing client no longer exists is rejected as well.

  **Breaking**: if you deliberately exchange access tokens issued to third-party applications, those requests now fail with `invalid_grant`. Use a first-party application to obtain the subject token instead.

- 6f43932ae9: declare the token signing algorithm that matches the signing key's curve

  Previously, every Elliptic Curve signing key was declared as `ES384` regardless of its curve, so tenants seeded with a custom P-256 or P-521 private key advertised an algorithm their key cannot sign and clients failed validation at the authorization endpoint. The declared algorithm now follows the key's actual curve: P-256 declares `ES256`, P-384 declares `ES384`, and P-521 declares `ES512`. RSA keys keep the `RS256` default.

- 508de60b9f: validate the subject token class in token exchange

  The `access_token` subject path of the token exchange grant falls back to JWT verification when the token is not a known opaque token. That fallback checked only the signature and the issuer, so any JWT signed by the tenant's keys was accepted as an access token — including an OIDC ID token, which is an authentication assertion and carries no API authorization. A client with token exchange enabled could therefore submit an ID token as `subject_token` and receive an API access token for that user.

  The JWT subject token is now required to carry the RFC 9068 `at+jwt` type header and a `client_id` claim before the account is resolved. Both are set unconditionally on every JWT access token Logto issues, so legitimate subject tokens are unaffected; ID tokens are rejected with `invalid_grant`.

- fafc8cd9f3: reject token issuance for suspended users

  Suspending a user revokes their sessions and tokens, but token issuance itself never checked the suspension flag — if revocation partially failed, a surviving refresh token kept working indefinitely. The OIDC `findAccount` hook now rejects suspended users with `invalid_grant`, mirroring how deleted users are handled, so all user token grants (refresh token, authorization code, device code, token exchange) and userinfo reject suspended users regardless of revocation state.

- 16f4b2e732: extend SSRF protection to webhook delivery and enterprise SSO connector requests

  Outbound requests to URLs supplied through the Management API are now blocked when they resolve to a special-use address such as loopback, a private range, or the cloud metadata endpoint (`169.254.169.254`). Previously a tenant admin could point a webhook URL or an enterprise SSO connector at an internal address and read the response back from the API error, letting them reach services on the deployment's own network.

  The check covers webhook delivery (including `POST /api/hooks/:id/test`), OIDC SSO connector discovery, token and userinfo requests, and SAML IdP metadata fetching. It runs when the connection is established, so a hostname that resolves to an internal address is rejected just like a literal IP, and every redirect hop is checked again.

  ## Action required

  Protection is enabled by default. If your deployment intentionally delivers webhooks or reaches SSO endpoints on a private network, list those destinations in `SSRF_ALLOWED_ADDRESSES` before starting Logto, as a comma-separated set of IP addresses or CIDR ranges:

  ```
  SSRF_ALLOWED_ADDRESSES=10.0.0.0/8,127.0.0.1
  ```

  Allowlisting the destinations is preferable to turning the protection off: every other special-use address, including the cloud metadata endpoint, stays blocked. Since CIMD accepts target URLs from unauthenticated callers, configuring an allowlist disables CIMD to prevent those callers from reaching private destinations. `SSRF_PROTECTION_DISABLED=true` also disables CIMD by turning the protection off entirely.

  Both variables are only honored in self-hosted deployments. `OIDC_PROVIDER_SSRF_PROTECTION_DISABLED`, which previously covered only the OIDC provider's own requests, keeps working as an alias for `SSRF_PROTECTION_DISABLED`.

- a481ffaba7: stop issuing user scopes a third-party application is no longer configured for

  Removing a user scope from a third-party application's consent settings used to affect only new authorization requests, and scopes already in a user's grant kept being issued. Now a refresh token exchange drops the removed scopes, an authorization resuming on an existing grant fails with `invalid_scope`, and an organization token request is rejected with `insufficient_scope` once the organizations scope is removed.

- 6d9e42c069: retry webhook deliveries on HTTP 5xx responses

  Webhook POST requests now retry up to 3 times when the endpoint returns any 5xx status, matching the documented delivery contract.

  Since retries may deliver the same webhook more than once, webhook receivers should process events idempotently.

- Updated dependencies [c377946617]
- Updated dependencies [ebfefb513d]
- Updated dependencies [317fa41400]
- Updated dependencies [f0d369f377]
- Updated dependencies [7978c638a9]
- Updated dependencies [ab106cdb82]
- Updated dependencies [b64d46d495]
- Updated dependencies [7464c6a97a]
- Updated dependencies [28c3c9283e]
- Updated dependencies [e6ed7d8be9]
- Updated dependencies [6dd496bd2e]
- Updated dependencies [8b2aaab9b0]
- Updated dependencies [28885b42d5]
- Updated dependencies [860188898f]
- Updated dependencies [16f4b2e732]
- Updated dependencies [c62e043982]
  - @logto/account@0.6.0
  - @logto/phrases-experience@1.15.0
  - @logto/core-kit@2.13.0
  - @logto/experience@1.22.0
  - @logto/console@1.40.0
  - @logto/schemas@1.43.0
  - @logto/language-kit@1.4.0
  - @logto/phrases@1.31.0
  - @logto/shared@3.4.3
  - @logto/cli@1.43.0
  - @logto/demo-app@1.5.0
  - @logto/device-demo-app@0.1.0
  - @logto/connector-kit@5.1.1

## 1.42.0

### Minor Changes

- 292da8db9: support wildcard email address patterns in custom email blocklist rules
- f21edfafdf: fire a `Grant.LimitExceeded` webhook event when OIDC grants are evicted due to exceeding the application's max allowed grants limit
- 7b1ba44fd: upgrade the OIDC provider to node-oidc-provider v9

  ## Security

  - revoking an opaque access token now also revokes all tokens under the same grant, including the refresh token. In v8, the refresh token stayed usable after revocation and could keep requesting new access tokens.

  ## Updates

  - the revocation endpoint now rejects JWT access tokens with `unsupported_token_type`, instead of returning a success response without actually revoking anything in v8.
  - add the RFC 8414 authorization server metadata endpoint (`/oidc/.well-known/oauth-authorization-server`).
  - remove the redundant `at_hash` claim from ID tokens issued at the token endpoint.
  - ID tokens no longer include the optional `typ: "JWT"` header. OpenID Connect defines ID tokens as JWTs and does not require clients to verify this header.

  ## Action required for custom ID token verification

  No action is required when using an official Logto SDK. If your integration performs custom ID token verification:

  - if it requires the `at_hash` claim on ID tokens returned by the token endpoint, update it to allow the claim to be absent.
  - if it requires the `typ: "JWT"` header, update it to allow the header to be absent.

- 829646a4a: add custom domain verification file support

  Admins can configure small text or JSON verification files for active custom domains. Files are limited to root-level filenames or paths under `/.well-known/`, with caps on count and content size. Exact GET and HEAD matches are served with safe content types while existing Logto routes take precedence.

- 893860c636: add email allowlist support for email registration and account email updates

### Patch Changes

- b560d17a4: require the `identities` user scope to retrieve stored third-party provider access tokens through the Account API, matching the other social and enterprise SSO identity endpoints
- fb9fcf36e8: atomic passwordless connector insert and old cleanup in a transaction

  Previously, creating a new email or SMS connector ran the INSERT and the DELETE of old connectors as two separate statements. A crash between them left duplicate connectors. Now both operations are wrapped in a single database transaction, so either both succeed or neither does.

- 8d2dade42: decode percent-encoded Redis cluster credentials so connections succeed when usernames or passwords include URL-reserved characters
- 959b203d1: fix TLS not being enabled for Redis cluster connections using the rediss protocol
- ea3ede350: remove email blocklist policy from public sign-in experience responses
- c75b16ad8: upgrade the HTTP framework from Koa 2 to Koa 3

  Logto now runs on Koa 3, the actively maintained release line that receives Koa's security fixes first. No behavior change is expected: all endpoints, OIDC flows, and API responses behave exactly as before.

- a1e0f2b680: prevent internal application secrets from being exposed through Management APIs
- 58cb52c705: strengthen OIDC provider outbound request security with SSRF protection enabled by default

  ## Action required

  Self-hosted deployments that need to reach trusted relying-party endpoints on private networks must set `OIDC_PROVIDER_SSRF_PROTECTION_DISABLED=true` before starting Logto; otherwise, leave the variable unset.

- d91696c70: automatically enable MFA after users bind a factor via Account APIs
- 2e1973d3a: prevent Account API verification codes from being sent to blocked email addresses
- Updated dependencies [af678dd84]
- Updated dependencies [292da8db9]
- Updated dependencies [1650be05e]
- Updated dependencies [ea3ede350]
- Updated dependencies [a1e0f2b680]
- Updated dependencies [829646a4a]
- Updated dependencies [893860c636]
- Updated dependencies [bfbe9c40b]
- Updated dependencies [58cb52c705]
- Updated dependencies [b4ef434b3b]
  - @logto/core-kit@2.12.0
  - @logto/console@1.39.0
  - @logto/phrases@1.30.0
  - @logto/schemas@1.42.0
  - @logto/experience@1.21.0
  - @logto/shared@3.4.2
  - @logto/account@0.5.0
  - @logto/cli@1.42.0
  - @logto/demo-app@1.5.0
  - @logto/device-demo-app@0.1.0
  - @logto/phrases-experience@1.14.1

## 1.41.0

### Minor Changes

- a923dcbdc: Make `POST /api/applications/:applicationId/roles` idempotent: role IDs already attached to the application are silently ignored instead of causing the request to fail with `422 application.role_exists`. The response is now `201` with body `{ roleIds, addedRoleIds }`, matching the response shape of `POST /api/users/:userId/roles`.

  Closes #8900.

- a305713bb2: expose the target organization to the access token JWT customizer for organization (API resource) tokens

  When Logto issues an organization access token (a token requested with both `organization_id` and `resource`), the access token JWT customizer now receives a `context.organization` object with the target organization's `id`, `name`, `description` and `customData`. Previously the customizer was invoked with the same payload as a regular user access token and had no way to know which organization the token was being issued for — the `organization_id` claim is only injected after the customizer runs.

  This lets scripts attach per-organization claims (for example mapping the Logto organization id to an internal id stored in `organization.customData`) without embedding a map of every organization the user belongs to into every token.

- c7f17d6c5c: rate-limit outbound verification-code and message sends per recipient and suppress delivery to unknown recipients

  Adds a mandatory, system-level per-recipient send rate limit across all email/SMS send paths (experience verification codes including MFA, the account and management verification-code APIs, `/me`, organization invitations, and the legacy interaction API), emits a `Message.RateLimited` webhook when a send is throttled, and suppresses verification-code delivery to unregistered recipients when registration is disabled to prevent account enumeration. The `Message.RateLimited` event is now selectable in the Console webhook settings.

- d41082bd7d: add app-level access control for applications

  Add a new application access control feature that allows administrators to restrict user access to applications. When enabled, users who do not have permission to access an application will see an access denied error message when they attempt to sign in or access the application. This feature can be configured in the Console Security settings.

  Supported custom control rules include:

  - User IDs
  - User roles
  - Organizations
  - Organization roles

  Refer to the documentation for more details: https://docs.logto.io/integrate-logto/app-level-access-control

- c1ff0c114: release account center profile page, custom profile fields at sign-up, and experience/account avatar upload from dev feature gates

  The collect-user-profile sign-up flow now respects the explicit `signUpProfileFields` list instead of always showing the full catalog. The account center profile page and avatar upload endpoints are no longer gated behind a dev feature flag.

- bcd517bacf: add independent Account Center passkey controls for passkey sign-in

  Admins can now configure passkey visibility separately from MFA in Account Center, and users can manage passkeys plus their passkey sign-in prompt preference when passkey sign-in is enabled.

- c2016a044c: add a configurable per-tenant password expiration policy

  Operators can enable password expiration from Console → Security → Password policy and set the number of days a password stays valid. When a password reaches the end of its valid period — or is manually expired for a specific user — the end user is forced through the forgot-password flow on their next password sign-in before they can continue. Users signing in via SSO or passkey are not affected.

  - **Console**: a new "Password expiration" card with an enable toggle and a valid-period (days) input, an inline reminder when sign-up requires no contact identifier to guarantee password recovery, and a per-user "Expire password" action on the user details page.
  - **Core / API**: the policy is stored on the sign-in experience (`passwordExpiration`) and enforced after password verification. `PATCH /api/users/:userId/password/expiration` lets admins manually expire a user's password, and deleting the last forgot-password connector is rejected while the policy is enabled.
  - **Experience**: an expired password prompts the user to reset it via the configured recovery method before sign-in completes.

  Legacy users without a recorded password-change date are anchored to the timestamp the policy was enabled, so they get a full valid period instead of being expired immediately.

- 67b99bba85: add per-tenant username policy enforcement and mirror preferred_username from username by default

  The sign-in experience now stores a per-tenant username policy (case sensitivity, length bounds, and allowed character types) that is enforced on end-user username writes: experience sign-up and profile fulfillment, the account API, and `/me`. Admin (Management API) writes keep the always-on baseline rules only.

  Switching usernames to case-insensitive is guarded: `PATCH /api/sign-in-exp` is rejected with a 409 while usernames that differ only by case exist, and the new `GET /api/sign-in-exp/username-policy/case-sensitivity-conflicts` endpoint reports such conflicts.

  For deployments using the legacy `CASE_SENSITIVE_USERNAME` environment variable: the effective case sensitivity is the per-tenant policy AND-combined with the env var, so usernames are treated case-insensitively if either is false. Existing `CASE_SENSITIVE_USERNAME=false` setups keep their behavior — the env var acts as a runtime override that forces case-insensitive handling for every tenant, and the per-tenant policy cannot re-enable case sensitivity while it is set. The env var is deprecated and slated for removal in the next major; migrate by unsetting it and configuring `usernamePolicy.caseSensitive` per tenant instead.

  The OIDC `preferred_username` claim now falls back to the user's `username` when `profile.preferredUsername` is unset, so standards-compliant clients receive a usable value out of the box.

- eb45edbe34: allow customizing verification code settings

  Admins can configure the verification code expiration duration and maximum retry attempts in Console Security settings.

### Patch Changes

- 811740be44: make organization role creation transactional when assigning initial scopes

  When creating an organization role with initial organization scopes or resource scopes, Logto now saves the role and its scope assignments in a single transaction. If any provided scope ID is invalid, the whole request fails without leaving a partially created role.

- 413b7ec1a7: map custom UI asset Azure Blob transport failures to retryable storage download errors
- 0213812375: avoid constructing a regular expression from user-controlled input in the email subaddressing blocklist check
- 209fa0a5cb: escape HTML attribute values in the SAML IdP auto-submit form

  When Logto acts as a SAML IdP, the auto-submit form posted to the SP's ACS interpolated `SAMLResponse`, `RelayState` and the action URL into HTML attributes without escaping. If a value contained a double quote, the browser truncated the attribute at that quote.

  This broke SPs that send a JSON string as `RelayState`: the SP received only `{` instead of the full value, losing the post-login context. The values are now HTML-escaped, so quotes and other markup characters round-trip intact (this also closes a reflected-markup injection vector in the interstitial page).

  In addition, the form action URL is now restricted to the `http`/`https` schemes before rendering. Escaping the attribute value alone does not neutralize a scriptable scheme such as `javascript:`, which the browser would execute on submission, so such URLs are now rejected.

- 37999f7fce: fix a flash of built-in styles on the hosted sign-in experience when custom CSS is configured

  Custom CSS was injected on the client via react-helmet, which mutates `<head>` asynchronously after the page had already painted with the built-in styles. The server-rendered experience HTML now inlines the configured custom CSS into `<head>`, so it is part of the cascade on the first paint. The `</style>` sequence in custom CSS is escaped so it cannot terminate the style element early, and the SSR data embedded in the inline `<script>` is now serialized with HTML-significant characters escaped to prevent script breakout.

- 9de40208e2: fix identifier-lockout sentinel misfiring because `count(*)` was treated as a string

  Postgres returns `count(*)` as a bigint that Slonik surfaces as a string. The sentinel added `1` to this value to decide whether to lock an identifier, so `'10' + 1` evaluated to `'101'` and the failed-attempt threshold (default 100) tripped far too early — roughly at 10 failed attempts. The count is now coerced to a number so the threshold is compared numerically.

- 5b5005db0d: fix custom UI asset upload timeout caused by Azure blob existence checks
- ba0e70c28b: support OIDC enterprise connector discovery endpoints that reject JSON-only response negotiation

  OIDC enterprise connectors can now fetch discovery configuration from providers that reject JSON-only response negotiation with `406 Not Acceptable`.

- 9847dfd13: fix one-time token consent handling for switch-account sign-in flows
- f56255a7ed: restrict account center step-up verification to user permission verification records
- 9118867f6c: prevent replaying an already accepted TOTP code during MFA verification

  Existing TOTP verification now records the accepted TOTP time-step counter and rejects any later verification that matches the same or an older counter. This enforces one-time use for TOTP codes across the RFC 6238 acceptance window.

- c98403862a: reject null bytes in OIDC request bodies and strip them from audit logs so malformed input returns a clean 400 instead of a 500

  A null byte (`U+0000`) in an `application/x-www-form-urlencoded` body sent to `/oidc/token` previously surfaced as a `500 Internal Server Error`. The actual cause was the audit log insert: PostgreSQL rejects null bytes in `jsonb` (error `22P05`), and because the insert runs in a `finally` block, that failure masked the original clean error. The OIDC body parser now rejects null bytes with a `400 invalid_request`, and audit log payloads are sanitized of null bytes before insert as defense in depth.

  Closes #8990.

- 72820ac41e: prevent theme flash in sign-in experience and account center

  Sign-in experience and account center now apply tenant theme, platform, and brand color before the app hydrates, reducing flashes of the wrong theme during initial page load.

- 9097054860: upgrade `samlify` to `^2.13.0`, which consistently XML-escapes attribute values in generated SAML assertions, and adapt the SAML application and SSO connector call sites to its stricter return types (`getAssertionConsumerService`, `getX509Certificate`, and the `createLoginResponse` binding-context union)
- 17c52384b: allow linking social identities in account center without password, email, or phone when the user has no legacy security verification methods
- Updated dependencies [e7b6e9de1]
- Updated dependencies [413b7ec1a7]
- Updated dependencies [92560f6b2e]
- Updated dependencies [a305713bb2]
- Updated dependencies [c7f17d6c5c]
- Updated dependencies [d41082bd7d]
- Updated dependencies [3d38ae2074]
- Updated dependencies [c1ff0c114]
- Updated dependencies [bcd517bacf]
- Updated dependencies [c2016a044c]
- Updated dependencies [72820ac41e]
- Updated dependencies [c73d32b5ee]
- Updated dependencies [b7386a5113]
- Updated dependencies [67b99bba85]
- Updated dependencies [67b99bba85]
- Updated dependencies [e1fadfb1a]
- Updated dependencies [67b99bba85]
- Updated dependencies [a88413689]
- Updated dependencies [eb45edbe34]
  - @logto/connector-kit@5.1.0
  - @logto/phrases@1.29.0
  - @logto/console@1.38.0
  - @logto/schemas@1.41.0
  - @logto/experience@1.20.0
  - @logto/phrases-experience@1.14.0
  - @logto/account@0.5.0
  - @logto/core-kit@2.11.0
  - @logto/shared@3.4.1
  - @logto/cli@1.41.0
  - @logto/demo-app@1.5.0
  - @logto/device-demo-app@0.1.0

## 1.40.1

### Patch Changes

- Updated dependencies [e4eaa5aef5]
  - @logto/core-kit@2.10.0
  - @logto/account@0.4.1
  - @logto/cli@1.40.1
  - @logto/console@1.37.0
  - @logto/demo-app@1.5.0
  - @logto/device-demo-app@0.1.0
  - @logto/experience@1.19.2
  - @logto/phrases-experience@1.13.3
  - @logto/schemas@1.40.1

## 1.40.0

### Minor Changes

- cc0d70335: add `enableCap=true` query parameter to `GET /logs` and `GET /hooks/:id/recent-logs` to reduce the chance of `statement_timeout` on tenants with very large log volumes.

  When the param is passed:

  - The count query short-circuits at ~10,000 rows, returning `10001` as a saturation sentinel.
  - The response includes a `Total-Number-Is-Capped: true` header when the cap is hit.
  - In capped responses, both `Link: rel="last"` and `Link: rel="next"` are omitted because the saturated count makes the derived page count unreliable. Clients should construct page URLs themselves and stop on an empty response.

  Default request behavior (without `enableCap`) is unchanged.

- 57c27d42f: add `start_time` and `end_time` query parameters to `GET /api/logs` and `GET /api/hooks/{id}/recent-logs` for filtering logs by a time window.

  Both are exclusive bounds in unix milliseconds (`createdAt > start_time AND createdAt < end_time`). Either value is optional; when both are present, the endpoint returns `400` if `start_time >= end_time`. Either value being non-numeric also returns `400`.

  On `GET /api/hooks/{id}/recent-logs`, supplying either `start_time` or `end_time` replaces the endpoint's default 24-hour lower bound so callers can query an arbitrary historical window. Default behavior (no time params supplied) is unchanged: the endpoint still returns logs from the last 24 hours.

- c4c34e6af0: enrich `Organization.Membership.Updated` webhook payload with explicit delta fields describing the exact membership change:

  - `addedUserIds` / `removedUserIds` on `POST /organizations/:id/users`, `PUT /organizations/:id/users`, and `DELETE /organizations/:id/users/:userId`.
  - `addedApplicationIds` / `removedApplicationIds` on `POST /organizations/:id/applications`, `PUT /organizations/:id/applications`, and `DELETE /organizations/:id/applications/:applicationId`.
  - `addedUserIds` on invitation accept (`PUT /organization-invitations/:id/status`) and experience-flow just-in-time provisioning (email-domain JIT and enterprise SSO JIT during sign-up / sign-in).

  Each delta array is capped silently at 5000 entries; for bulk operations that exceed the cap, consumers should reconcile authoritative membership via `GET /organizations/:id/users` or `GET /organizations/:id/applications`. Empty deltas are omitted from the payload entirely, and consumers must treat a missing field as "no change on that side," not as "an empty change." The `PUT` replace handlers report the truly-new and truly-removed IDs (not the entire declared set). Re-accepting an invitation by a user who is already a member still produces the legacy `{ organizationId }`-only shape.

  No breaking change: the four delta fields are additive optional fields; the previously emitted `data: null` field is unchanged. See the [webhook reference](https://docs.logto.io/developers/webhooks/webhooks-request#organizationmembershipupdated-payload) for the full payload contract.

  Supersedes #8752, thanks @chiche84.

- 42f3969840: add protected app ID token claim scopes and tenant custom domain SDK endpoint support

  Protected App settings in Console let you choose which ID token claims (such as `roles`, `custom_data`, and `organizations`) are forwarded to your origin via the `Logto-ID-Token` header. When a tenant custom domain is active, Protected App remote config uses that domain as the SDK endpoint.

### Patch Changes

- ebbc8f43aa: declare `additionalProperties: true` on arbitrary JSON object schemas in the OpenAPI document. Generated TypeScript clients (e.g. `@logto/api`) now type fields such as `customData` as `{ [key: string]: unknown }` instead of `Record<string, never>`, which previously forbade every property at compile time
- a27d81309: allow users who have no password, no primary email, and no primary phone to set their initial password without a verification record through Account API
- 671a7b73d7: read admin tenant signing keys directly from the database in OSS to reduce self-hosted deployment friction

  Self-hosted OSS deployments no longer need extra host or DNS mappings that let the Logto container fetch its own admin tenant OIDC configuration through the externally configured endpoint.

- 3edda5243: speed up `GET /organizations/:id/users` on large memberships by aggregating roles via `LATERAL`

  The entities query for `getUsersByOrganizationId` joined `organization_role_user_relations` and `organization_roles` before applying `GROUP BY users.id` + `LIMIT`. Postgres had to build the entire `members × roles_per_member` intermediate result on every paginated request, aggregate it, then slice. A 20-row page over a 10k-member org with 3 roles each materialized ~30k intermediate rows regardless of page size.

  The rewrite moves the role aggregation into a `LATERAL` subquery joined per user row. `LIMIT` now prunes the outer user set before the role-table lookups fire, so the aggregation runs `limit` times instead of once over the full join, and each lateral lookup hits `organization_role_user_relations__tenant_id_org_id_user_id` (added in the prior Phase 0.5 migration) directly. The row ordering, previously incidental under the `GROUP BY` plan, is now pinned by an explicit `ORDER BY` so pagination is deterministic across calls.

- 26c8c3f2ed: add `TwoRelationsQueries.replaceWithDelta()` for high-cardinality relation tables; switch `PUT /organizations/:id/users` to use it

  The existing `replace()` runs `DELETE WHERE schema1_id = X` + bulk `INSERT` inside a transaction, rewriting O(N) rows on every call. The new `replaceWithDelta()` computes the added/removed sets in a single CTE statement, so a no-op call writes zero rows and a one-row delta writes exactly one row. It returns `{ added, removed }` so downstream consumers (notably the membership-webhook payload work in LOG-13462) can read the delta without a re-query.

  `replace()` is unchanged. The new method is opt-in. This PR migrates one call site — `PUT /organizations/:id/users` — where organization membership can grow into the 10k+ range. The other nine `TwoRelationsQueries` subclasses continue to use `replace()`.

  For relation tables upstream of an `on delete cascade` FK (e.g. `organization_user_relations` → `organization_role_user_relations`), `replace()` cascades for every current row on every call — silently dropping dependents of unchanged members. `replaceWithDelta()` only cascades for truly-departing rows, so dependents of surviving members are preserved. The migrated `PUT /organizations/:id/users` now keeps a member's role assignments when their membership survives the PUT; a new integration test guards this.

- 16553c027: expose `isCurrent` on the Account API sessions response

  `GET /api/my-account/sessions` now returns `isCurrent: boolean` on every entry. The session whose OIDC uid backs the calling access token is `true`; the others are `false`. Use this to mark the "This device" entry in session-management UIs and to avoid revoking the caller's own session.

  The admin user-sessions endpoints (`GET /users/:userId/sessions` and `GET /users/:userId/sessions/:sessionId`) are unchanged — they have no caller-session concept and continue to use the original response shape.

  Closes [#8681](https://github.com/logto-io/logto/issues/8681).

- Updated dependencies [32c40b1ad]
- Updated dependencies [8407ecd410]
- Updated dependencies [346816a350]
- Updated dependencies [2ae0a420f]
- Updated dependencies [6b9944d01f]
- Updated dependencies [fafe81e8f]
- Updated dependencies [617275158]
- Updated dependencies [7b7a5c8f6]
- Updated dependencies [41a56f79e3]
- Updated dependencies [42f3969840]
- Updated dependencies [16553c027]
- Updated dependencies [32c9ea4d81]
- Updated dependencies [7c30c2adb]
- Updated dependencies [be5fa483a2]
  - @logto/account@0.4.1
  - @logto/phrases-experience@1.13.2
  - @logto/console@1.37.0
  - @logto/experience@1.19.2
  - @logto/schemas@1.40.0
  - @logto/connector-kit@5.0.1
  - @logto/cli@1.40.0
  - @logto/demo-app@1.5.0
  - @logto/device-demo-app@0.1.0

## 1.39.0

### Minor Changes

- ab073bb65f: support blocking token issuance when custom JWT scripts fail

  This update adds configurable JWT customizer error handling for access tokens and client credentials flows.

  - core now preserves `api.denyAccess()` as `access_denied` and converts other blocking-mode script failures into localized `invalid_request` responses
  - console adds a dedicated `Error handling` tab for configuring the behavior, defaults `blockIssuanceOnError` to enabled for newly created scripts, keeps existing scripts without a saved value on the legacy disabled default, and aligns the related guidance copy
  - schemas, phrases, and integration coverage are updated to match the new blocking behavior and localized error messages

- 3350b13ec8: add grace period support to private signing key rotation

  This update adds support for a grace period during private signing key rotation, through the environment variable `PRIVATE_KEY_ROTATION_GRACE_PERIOD`, or CLI `--gracePeriod` option.

  During the grace period, the new signing key is marked as "Next", and the existing signing key remains active. This allows for a smoother transition when rotating keys, as it provides a window of time for clients to refresh cached JWKS without experiencing downtime or authentication failures.

  After the grace period ends, the new private signing key will transition to "Current" state, and the old signing key will be marked as "Previous".

  Check out the [documentation](https://docs.logto.io/logto-oss/using-cli/rotate-signing-keys) for more details.

### Patch Changes

- 5c83985dbe: return response bodies from organization user and role assignment APIs

  - POST `/organizations/:id/users` now returns `{ userIds: string[] }` echoing the user IDs that were sent with the request
  - POST `/organizations/:id/users/:userId/roles` now returns `{ organizationRoleIds: string[] }` with the final deduplicated role IDs that were assigned, resolved from any provided role names

- 8eeba717c0: return a unified verification_code.code_mismatch error in forgot-password flows to prevent account enumeration

  Forgot-password verification no longer exposes whether an email or phone exists through differing error responses.

- 33a588e34f: fix: pass request IP to connector when sending verification codes
- Updated dependencies [cc9857d073]
- Updated dependencies [93523a1ae0]
- Updated dependencies [ab073bb65f]
- Updated dependencies [d4570beed5]
- Updated dependencies [3350b13ec8]
  - @logto/experience@1.19.1
  - @logto/core-kit@2.9.0
  - @logto/console@1.36.0
  - @logto/phrases@1.28.0
  - @logto/schemas@1.39.0
  - @logto/account@0.4.0
  - @logto/cli@1.39.0
  - @logto/shared@3.4.0
  - @logto/demo-app@1.5.0
  - @logto/device-demo-app@0.1.0
  - @logto/phrases-experience@1.13.1

## 1.38.0

### Minor Changes

- 43548d10a4: add `includePasswordHash` query parameter to `GET /users` and `GET /users/:userId`

  When set to `true`, the response will include `passwordDigest` and `passwordAlgorithm` fields. This is intended for migration use cases where the raw password hash is needed.

- 7cee48bd97: support OAuth 2.0 Device Authorization Grant (device flow)

  Device flow lets users sign in on input-limited devices such as smart TVs, CLI tools, IoT gadgets, and gaming consoles by completing authentication on a separate device like a phone or laptop.

  How it works:

  1. The device displays a short user code and a verification URL.
  2. The user opens the URL on another device, enters the code, and signs in.
  3. Once approved, the original device receives tokens and completes authentication.

  To create a device flow application in Console:

  - Select "Input-limited app / CLI" under the Native framework list, or
  - Create an app without framework, then choose "Device flow" as the authorization flow, or
  - Create a third-party Native app, then choose "Device flow" as the authorization flow.

  The application settings page shows a device-flow-specific guide and a built-in demo you can try immediately.

- d189d8f5aa: introduce user application grant management endpoints for account and management APIs

  Account API:

  - Added `GET /my-account/grants` to list active application grants for the current user.
  - Added `DELETE /my-account/grants/:grantId` to revoke a specific grant for the current user.

  Management API:

  - Added `GET /users/:userId/grants` to list active application grants for a given user.
  - Added `DELETE /users/:userId/grants/:grantId` to revoke a specific grant for a given user.

  Grant listing endpoints support an optional `appType` query parameter:

  - `appType=firstParty` to list first-party app grants only.
  - `appType=thirdParty` to list third-party app grants only.
  - Omit `appType` to return all active grants.

- 56cec74a00: support sentinel protection for MFA verification routes

  TOTP, WebAuthn, and backup code MFA verifications now report activity to Sentinel so repeated failures can be detected and blocked consistently during multi-factor authentication.

  The new MFA-specific Sentinel actions keep MFA attempts isolated from the shared primary sign-in pool, which avoids lockouts leaking across unrelated verification stages or factors.

- 67463a9ed6: add support for replacing authenticator app via a dedicated `/authenticator-app/replace` route in Account Center, with a new PUT endpoint in Account API for idempotent TOTP replacement.
- 5b7f1cb794: support configurable oidc session ttl and add oidc session config management apis

  - Updated OIDC provider initialization logic to respect `oidc.session.ttl` from `logto-config` instead of using only a hard-coded session TTL.
    When `oidc.session.ttl` is provided, it overrides the default session TTL.
  - The custom session TTL is loaded during OIDC provider initialization.
    For OSS deployments, restart the service instance after config changes so the server can pick up the latest OIDC config updates. To apply OIDC config updates automatically without restarting the service, [enable central redis cache](https://docs.logto.io/logto-oss/central-cache).
  - Added management APIs to manage OIDC session config (currently `ttl` only):
    - `GET /api/configs/oidc/session`
    - `PATCH /api/configs/oidc/session`

- a023a97c7c: add a new MFA onboarding page for users to explicitly enable optional MFA

  For users who are not required to set up MFA, we added a new page after credential verification in the sign-in flow to explicitly ask whether they want to enable optional MFA for better account security.

  This is especially important when the passkey sign-in feature is available, since passkeys can be used for both sign-in and MFA verification, and users who set up a passkey for sign-in might not want to enable it as an MFA factor at the same time.

- 6dbafe5f26: support access token exchange for service-to-service delegation

  The standard `subject_token_type` value `urn:ietf:params:oauth:token-type:access_token` now supports access token exchange. This allows services to exchange access tokens (both opaque and JWT formats) issued by Logto for new access tokens with different audiences, enabling service-to-service delegation scenarios.

  Token validation order:

  1. If token starts with `sub_` prefix, treat as legacy impersonation token (backward compatibility)
  2. Try to find as opaque access token via oidc-provider
  3. Fallback to JWT verification using the issuer's JWK set

  Access tokens are not consumption-tracked, allowing the same token to be exchanged multiple times (e.g., by different services).

  Additionally, a new `urn:logto:token-type:impersonation_token` type has been added for explicit impersonation token handling.

- a816cf77cb: support adaptive MFA

  - In Console, the MFA settings page always exposes the adaptive MFA option and saves `adaptiveMfa` configuration in the sign-in experience payload.
  - In Core, when adaptive MFA is enabled in the sign-in experience config, the sign-in flow evaluates adaptive MFA rules against the current sign-in context and requires MFA verification when those rules are triggered.
  - The sign-in context is now consistently persisted into interaction data, so custom-claims scripts can read it from `context.interaction.signInContext`.
  - The `PostSignInAdaptiveMfaTriggered` webhook event is emitted when adaptive MFA forces MFA during sign-in.

- a023a97c7c: support passkey sign-in authentication method

  ### Summary

  Passkey sign-in provides a faster, passwordless sign-in experience that reduces friction for end users and helps improve account security. It removes repeated password entry for returning users, works with platform authenticators users already trust (for example Face ID, Touch ID, Windows Hello), and offers a smoother path from account creation to subsequent sign-ins.

  #### Bind passkey for sign-in

  After passkey sign-in is enabled, new users are prompted to bind a passkey during registration. Existing users who have not bound a passkey (WebAuthn) factor yet can be guided to bind one in a later sign-in flow. If a user already has a WebAuthn credential from MFA setup, that credential can be reused directly for passkey sign-in without requiring another registration step.

  #### Various sign-in flows to support different user journeys and preferences

  1. **Passkey sign-in button**: When **Show passkey sign-in button** is enabled, users can click **Continue with passkey** on the sign-in page to immediately trigger the browser passkey chooser and complete sign-in.
  2. **Identifier-first flow (button hidden)**: When **Show passkey sign-in button** is disabled, sign-in follows an identifier-first flow. Users first enter an identifier (for example email or username) on the first screen. On the next step, the flow prioritizes passkey and prompts users to **Verify via passkey** before falling back to password or verification code when needed.
  3. **Allow autofill**: When **Allow autofill** is enabled, supported browsers can show passkey suggestions directly from the identifier input on the sign-in page. Users can select a previously saved passkey from the autofill popup and sign in with minimal extra input.

  Check out our [documentation](https://docs.logto.io/end-user-flows/sign-up-and-sign-in/passkey-sign-in) for more details.

- 74c993a91e: introduce session management endpoints for account and management APIs, with optional grants revocation and richer session context.

  Account APIs:

  - List active user sessions: `GET /my-account/sessions`.
  - Revoke a user session by ID: `DELETE /my-account/sessions/:sessionId`.
    - Optional query param `revokeGrantsTarget`: `all` revokes grants for all apps; `firstParty` revokes only first-party app grants.
    - When grants are revoked, previously issued opaque access tokens and refresh tokens for those grants will be invalidated.
  - Add a new account center permission setting `session` with `off`, `readOnly`, and `edit` to control access to the session management account APIs.
  - These endpoints are also gated by the `urn:logto:scope:sessions` user scope (`UserScope.Sessions`). Only tokens with this scope granted can access these endpoints.

  Management APIs:

  - List active user sessions: `GET /users/:userId/sessions`.
  - Get a single active user session: `GET /users/:userId/sessions/:sessionId`.
  - Revoke a user session by ID: `DELETE /users/:userId/sessions/:sessionId`.
    - Optional query param `revokeGrantsTarget`: `all` revokes grants for all apps; `firstParty` revokes only first-party app grants.
    - When grants are revoked, previously issued opaque access tokens and refresh tokens for those grants will be invalidated.

  Session context:

  - Record user IP, user agent, and GEO location (when available from injected-headers) in interaction submission data so it can be returned in `session.lastSubmission`.

- d2afe7351f: add app-level `maxAllowedGrants` config and enforce concurrent grant limits on authorization success

  1. Extended application `customClientMetadata` with a new optional field `maxAllowedGrants`.
     - Use this field to configure the max concurrent grants limit for the current app.
     - Default is `undefined`; when not provided, no concurrent grant limit is applied.
  2. Added a new OIDC `authorization.success` event listener.
     - Triggered after each successful user authorization.
     - Validates concurrent grants against the current authorization client and user.
     - If `customClientMetadata.maxAllowedGrants` is configured, revokes the oldest grants when the active grant count exceeds the limit.

### Patch Changes

- 7991ca7d79: use literal JSONB keys in OIDC adapter `findByUid` and `findByUserCode` queries to ensure expression indexes can be used under prepared generic plans
- 634efcbbec: retry Postgres pool initialization on transient connection errors
- 413c602ed3: support `hex:`-prefixed PBKDF2 salt values in legacy password verification during user import
- 4c70c3631f: improve token exchange performance

  Cache the minimal OIDC resource lookup at the query layer and pre-generating the grant ID during token issuance to avoid an extra write just for grant creation.

- Updated dependencies [7cee48bd97]
- Updated dependencies [56cec74a00]
- Updated dependencies [d189d8f5aa]
- Updated dependencies [67463a9ed6]
- Updated dependencies [74c993a91e]
- Updated dependencies [a023a97c7c]
- Updated dependencies [343410f2b0]
- Updated dependencies [d2afe7351f]
- Updated dependencies [4ab0497277]
- Updated dependencies [4e25126228]
- Updated dependencies [a816cf77cb]
- Updated dependencies [5ab931e7ac]
- Updated dependencies [6eb14455a0]
- Updated dependencies [5b7f1cb794]
- Updated dependencies [a023a97c7c]
- Updated dependencies [74c993a91e]
- Updated dependencies [5b7f1cb794]
- Updated dependencies [4e25126228]
- Updated dependencies [d2afe7351f]
  - @logto/experience@1.19.0
  - @logto/console@1.35.0
  - @logto/phrases@1.27.0
  - @logto/phrases-experience@1.13.0
  - @logto/schemas@1.38.0
  - @logto/account@0.3.0
  - @logto/core-kit@2.8.0
  - @logto/connector-kit@5.0.0
  - @logto/language-kit@1.3.0
  - @logto/demo-app@1.5.0
  - @logto/cli@1.38.0
  - @logto/device-demo-app@0.1.0

## 1.37.1

### Patch Changes

- Updated dependencies [57b0008ee8]
  - @logto/core-kit@2.7.1
  - @logto/account@0.2.0
  - @logto/cli@1.37.1
  - @logto/console@1.34.0
  - @logto/demo-app@1.5.0
  - @logto/experience@1.18.2
  - @logto/phrases-experience@1.12.2
  - @logto/schemas@1.37.1

## 1.37.0

### Minor Changes

- 32d1562699: add out-of-the-box account center app

  Summary

  - Release the Account Center single-page app as a built-in Logto application for end users.
  - Support profile updates for primary email, phone, username, and password with verification flows.
  - Provide MFA management for TOTP, backup codes (download/regenerate), and passkeys (WebAuthn), including rename and delete actions.
  - Gate sensitive operations behind password/email/phone verification and surface dedicated success screens.

  To learn more about this feature, please refer to the documentation: https://docs.logto.io/end-user-flows/account-settings/by-account-api

- eced1f02d4: add application context to JWT customizer

  The application context is now available in the JWT customizer script for both access token and client credentials token types. This allows you to access application details (e.g., name, description, custom data) when customizing JWT claims.

- b8ca1a40c7: support ID token claims configuration

  You can now customize which additional claims (e.g., `custom_data`, `identities`, `roles`, `organizations`, `organization_roles`) are included in the ID token via Console or Management API.

### Patch Changes

- b7632ab97b: ensure built-in Account center and Demo app automatically register custom-domain callback URLs as valid redirect URIs

  - Issue: On custom-domain requests, Account center signs in with `redirect_uri` based on `window.location.origin` (for example `https://custom.example.com/account`), but built-in client metadata was generated from default tenant URLs only, so OIDC validation could reject it with `invalid_redirect_uri`. Demo app had the same gap.
  - Fix: Updated `getTenantUrls` to accept an optional runtime endpoint and include it in the deduplicated tenant URL list. Then updated built-in metadata generation for both Account center and Demo app to pass `envSet.endpoint`, so redirect/logout URIs now include the active custom domain automatically.

- bb2f4ea7c7: fix the issue that the "Tell us about yourself" section does not appear during signup when only optional custom profile fields are configured

  Previously, the `hasMissingExtraProfileFields` method only checked for required custom profile fields, causing the "Tell us about yourself" section to not appear during signup when only optional fields were configured.

  Now, the method also checks for optional fields and whether the user has submitted the extra profile form, ensuring that the section is always displayed as expected.

- Updated dependencies [32d1562699]
- Updated dependencies [eced1f02d4]
- Updated dependencies [3c47f4f947]
- Updated dependencies [b8ca1a40c7]
  - @logto/account@0.2.0
  - @logto/cli@1.37.0
  - @logto/schemas@1.37.0
  - @logto/console@1.34.0
  - @logto/phrases@1.26.0
  - @logto/experience@1.18.2
  - @logto/demo-app@1.5.0

## 1.36.0

### Minor Changes

- 7cbe315dde: support token exchange grant type with app-level control

  - Add `allowTokenExchange` field to `customClientMetadata` to control whether an application can initiate token exchange requests
  - Machine-to-machine applications now support token exchange
  - All new applications will have token exchange disabled by default, you can enable it in the application settings
  - For backward compatibility, existing first-party Traditional, Native, and SPA applications will have this enabled
  - Third-party applications are not allowed to use token exchange
  - Add UI toggle in Console with risk warning for public clients (single-page application / native application)

- c8b2caec5c: add trust-unverified-email support for OIDC social connector and OIDC-based enterprise SSO connectors

  - Add `trustUnverifiedEmail` to the OIDC social connector config (default `false`) to allow syncing emails when `email_verified` is missing or false
  - Apply the setting in core OIDC/Azure OIDC SSO connectors and expose it in the Admin Console with new tips and translations

- ce65b07964: support wildcard patterns in redirect URIs

  Added support for wildcard patterns (`*`) in redirect URIs to better support dynamic environments like preview deployments.

  Rules (web only):

  - Wildcards are allowed for http/https redirect URIs in the hostname and/or pathname.
  - Wildcards are rejected in scheme, port, query, and hash.
  - Hostname wildcard patterns must contain at least one dot to avoid overly broad patterns.

### Patch Changes

- a4093a4aed: fix enterprise sso account not exist error code

  Fixes the enterprise SSO account not exist error code to use a specific one instead of the generic social account one.

- 7f8b9cd769: remove default pagination from `GET /organizations/:id/jit/email-domains`

  This refactor fixes an issue in the Logto Console.

  Previously, default pagination (page size = 20) was implicitly enabled on the
  `GET /organizations/:id/jit/email-domains` endpoint. However, in the Logto Console’s Organization details page, JIT email domains are displayed in a single multi-input field, which does not support pagination. As a result, only the first 20 records were returned and displayed, leading to confusing behavior and unexpected bugs.

  Since the number of JIT email domains is currently expected to be relatively small, this change removes the default pagination behavior from the API. Clients may still explicitly enable pagination by providing pagination query parameters (for example, `page` and `page_size`). If no pagination query parameters are provided, the API will return the full list of JIT email domain records.

- 10a9e68f1d: allow skipping mandatory sign-up identifier collection for social sign-in and sign-up

  ## Background

  Previously, Logto enforced mandatory user identifier collection during both sign-in and sign-up flows. Users were required to provide all identifiers configured as mandatory in the sign-up settings. This behavior applies to all sign-in methods except for enterprise SSO.

  For example:

  1. A new user signs up via a GitHub social connector
  2. The IdP does not provide a verified email address
  3. Email is configured as a mandatory sign-up identifier in Logto
  4. In this case, the user would be prompted to provide and verify an email address before the account could be successfully created.

  ## Problem

  For iOS mobile app users, Apple App Store guidelines mandate social sign-in options like "Sign in with Apple" should not require additional information collection beyond what is provided by the social IdP. Enforcing additional identifier collection during social sign-in can result in app review rejection.

  ## Solution

  We have updated the sign-in-experience settings with a new option `skipRequiredIdentifiers` for social sign-in and sign-up flows. When enabled, this option allows users to bypass the mandatory identifier collection step during social sign-in and sign-up.

  By default, this option is set to `false` to maintain existing behavior. Administrators can enable this option in the sign-in experience settings if they wish to allow users to skip mandatory identifier collection during social sign-in and sign-up.

  On Logto console, this option is represented as a checkbox labeled "Require users to provide missing sign-up identifier" on the sign-in experience configuration page under the "Social sign-in" section. Checked by default.

- 1fc65a2536: return role assignment results in user role APIs

  - POST `/users/:userId/roles` now returns `{ roleIds: string[]; addedRoleIds: string[] }` where `roleIds` echoes the requested IDs, and `addedRoleIds` includes only the IDs that were newly created (existing assignments are omitted)
  - PUT `/users/:userId/roles` now returns `{ roleIds: string[] }` to confirm the final assigned roles

- 317f9744d1: allow disabling Postgres `statement_timeout` for PgBouncer/RDS Proxy

  - add `DATABASE_STATEMENT_TIMEOUT` parsing in shared, core, and CLI
  - set `DATABASE_STATEMENT_TIMEOUT=DISABLE_TIMEOUT` to omit the startup parameter

- Updated dependencies [d65fa52917]
- Updated dependencies [fce241ad25]
- Updated dependencies [a4093a4aed]
- Updated dependencies [d65fa52917]
- Updated dependencies [7cbe315dde]
- Updated dependencies [c8b2caec5c]
- Updated dependencies [10a9e68f1d]
- Updated dependencies [317f9744d1]
- Updated dependencies [ce65b07964]
  - @logto/console@1.33.0
  - @logto/experience@1.18.1
  - @logto/schemas@1.36.0
  - @logto/phrases@1.25.0
  - @logto/shared@3.3.1
  - @logto/cli@1.36.0
  - @logto/core-kit@2.7.0
  - @logto/account@0.1.0
  - @logto/demo-app@1.5.0
  - @logto/phrases-experience@1.12.1

## 1.35.0

### Minor Changes

- 116dcf5e7d: support reCaptcha domain customization

  You can now customize the domain for reCaptcha, for example, using reCaptcha with `recaptcha.net` domain.

- d551f5ccc3: support creating third-party SPA and Native applications

  Previously, only traditional web applications could be marked as third-party apps. Now you can also create third-party single-page applications (SPA) and native applications, enabling more flexible OAuth/OIDC integration scenarios.

- 7c87ebc068: add client IP address to passwordless connector message payload

  The `SendMessageData` type now includes an optional `ip` field that contains the client IP address of the user who triggered the message. This can be used by HTTP email/SMS connectors for rate limiting, fraud detection, or logging purposes.

- 116dcf5e7d: support reCAPTCHA Enterprise checkbox mode

  You can now choose between two verification modes for reCAPTCHA Enterprise:

  - **Invisible**: Score-based verification that runs automatically in the background (default)
  - **Checkbox**: Displays the "I'm not a robot" widget for user interaction

  Note: The verification mode must match your reCAPTCHA key type configured in Google Cloud Console.

### Patch Changes

- a6858e76cf: update SAML relay state length and improve error handling

  The data type of the `relay_state` column in the `saml_application_sessions` table has been changed from varchar(256) to varchar(512) to accommodate longer Relay State values. For example, when Firebase acts as a Service Provider and initiates a SAML request, the relay state length is approximately 300-400 characters, which previously prevented Firebase from integrating with Logto as an SP before this fix.

  Additionally, we have updated the error handling logic in the APIs related to the SAML authentication flow to make error messages more straightforward.

- 462e430445: update the `getI18nEmailTemplate` fallback logic to also attempt to retrieve the `generic` template with default locale, if both the locale-specific and fallback templates are unavailable
- Updated dependencies [a6858e76cf]
- Updated dependencies [116dcf5e7d]
- Updated dependencies [e751e8d5ce]
- Updated dependencies [462e430445]
- Updated dependencies [d551f5ccc3]
- Updated dependencies [7c87ebc068]
- Updated dependencies [116dcf5e7d]
  - @logto/phrases@1.24.0
  - @logto/schemas@1.35.0
  - @logto/experience@1.18.0
  - @logto/console@1.32.0
  - @logto/connector-kit@4.7.0
  - @logto/demo-app@1.5.0
  - @logto/account@0.1.0
  - @logto/cli@1.35.0

## 1.34.0

### Minor Changes

- 08f887c448: support cross-app authentication callbacks within the same browser session

  When multiple applications are initiating authentication requests within the same browser session,
  authentication callbacks may interfere with each other due to the shared `_interaction` cookie.

  To resolve this, we now change the cookie from a plain UID string to a structured mapping object
  `{ [app_id]: interaction_uid }`, and maintain the `app_id` in either the URL search parameters or HTTP
  headers for all authentication-related requests and redirects. This ensures that each application can
  correctly identify its own authentication context without interference from others.

  The fallback mechanism is also implemented to ensure backward compatibility.

- c3266a917a: add a new webhook event "Identifier.Lockout", which is triggered when a user is locked out due to repeated failed sign-in attempts

### Patch Changes

- 900201a48c: align refresh token grant lifetime with 180-day TTL

  Refresh tokens were expiring after 14 days because the provider grant TTL was still capped at the default two weeks, regardless of the configured refresh token TTL.

  Now set the OIDC grant TTL to 180 days so refresh tokens can live for their configured duration, also expand the refresh token TTL up to 180 days.

- dadbea6936: fix email/phone template selection during sign up

  Previously, the send code API (Experience API) always switched to the `TemplateType.BindMfa` email template as soon as an interaction already had an identified user. During multi-step sign-up flows (for example, username + email), the interaction can already identify the user before the email step finishes, so legitimate sign-up verifications were mistakenly treated as MFA binding and used the wrong template.

  The fix checks if the email/phone identifier is part of the sign-up identifiers. If it is, then we are still in the sign-up flow and should use the appropriate sign-up email/phone template. Only when the email/phone is not part of the sign-up identifiers (meaning the sign-up flow is complete) and the interaction has an identified user, do we switch to the `BindMfa` template.

- c6554587ee: improve SSO connectors with case-insensitive domain matching

  According to the latest standards, email domains should be treated as case-insensitive. To ensure robust and user-friendly authentication, we need to locate SSO connectors correctly regardless of the letter case in the provided email domain.

  - Domain normalization on insert: The domains configured for SSO connectors are now normalized to lowercase before being inserted into the database. This ensures consistency and prevents issues arising from varied casing. As part of this change, identical domains with different casing will be treated as duplicates and rejected to maintain data integrity.
  - Case-insensitive search for SSO connectors: The get SSO connectors by email endpoint has been updated to perform a case-insensitive search when matching email domains. This guarantees that the correct enabled SSO connector is identified, regardless of the casing used in the user's email address.

- Updated dependencies [900201a48c]
- Updated dependencies [08f887c448]
- Updated dependencies [c3266a917a]
  - @logto/schemas@1.34.0
  - @logto/experience@1.17.0
  - @logto/console@1.31.0
  - @logto/phrases@1.23.0
  - @logto/account-center@0.1.0
  - @logto/cli@1.34.0
  - @logto/demo-app@1.5.0

## 1.33.0

### Minor Changes

- dff3918c8d: add API for MFA skip controls

  expose logto_config endpoints in account and management APIs for managing MFA skip controls

  - /api/my-account/logto-configs
  - /api/admin/users/:userId/logto-configs

- 4f5b4e33dc: append `applicationId` to the experience API audit logs

### Patch Changes

- f55e171956: fix a bug that the `locale` param used in email templates does not respect the user custom languages
- e5d3dd3278: remove deprecated interaction API endpoints from OpenAPI swagger documentation.

  The legacy interaction API endpoints are no longer supported and have been replaced by the Experience API endpoints.

- bb495efcae: add body-based personal access token APIs

  introduce PATCH/POST endpoints that accept token names in the request body to support special characters while keeping path-based routes for compatibility:

  - PATCH /api/users/{userId}/personal-access-tokens
  - POST /api/users/{userId}/personal-access-tokens/delete

- Updated dependencies [3ed4d0a91e]
- Updated dependencies [bb495efcae]
- Updated dependencies [568db900bb]
- Updated dependencies [7a32a89911]
- Updated dependencies [47dbdd8332]
  - @logto/experience@1.16.1
  - @logto/console@1.30.0
  - @logto/phrases@1.22.0
  - @logto/demo-app@1.5.0
  - @logto/schemas@1.33.0
  - @logto/cli@1.33.0

## 1.32.0

### Minor Changes

- ad4f9d6abf: add support to the OIDC standard authentication parameter `ui_locales`

  We are now supporting the standard OIDC `ui_locales` auth parameter to customize the language of the authentication pages. You can pass the `ui_locales` parameter in the `signIn` method via the `extraParams` option in all Logto SDKs.

  ### What it does

  - Determines the UI language of the Logto-hosted sign-in experience at runtime. Logto picks the first language tag in `ui_locales` that is supported in your tenant's language library.
  - Affects email localization for messages triggered by the interaction (e.g., verification code emails).
  - Exposes the original value to email templates as a variable `uiLocales`, allowing you to include it in the email subject/content if needed.

  ### Example

  If you want to display the sign-in page in French (Canada), you can do it like this:

  ```ts
  await logtoClient.signIn({
    redirectUri: 'https://your.app/callback',
    extraParams: {
      ui_locales: 'fr-CA fr en',
    },
  });
  ```

  Refer to the [documentation](https://docs.logto.io/end-user-flows/authentication-parameters/ui-locales) for more details.

- 1fb8593659: add email/phone MFA via verification codes

  Summary

  - Add two new MFA factors: Email verification code and SMS (phone) verification code.
  - Support binding these factors during registration or first sign-in when MFA is required.
  - Support verifying these factors on subsequent sign-ins with dedicated MFA verification pages.
  - Update Console to configure these factors and surface guidance/conflict warnings.
  - Support customizing forgot password methods in Sign-in Experience (related).

  To learn more about this feature, please refer to the documentation: https://docs.logto.io/end-user-flows/mfa

- 0ef4260e34: unify branding customization options between applications and organizations

  We are now offering a more unified experience for branding customization options between applications and organizations, including:

  - Branding colors (light and dark mode)
  - Branding logos and favicons (both light and dark mode)
  - Custom CSS

  When all branding customization options are set, the precedence of the options are as follows:
  Organization > Application > Omni sign-in experience settings

### Patch Changes

- 1e77967e7c: fix(core): bind WebAuthn `rpId` to request domain for account api

  - Before: WebAuthn registration via the account API always bound passkeys to the Logto default domain.
  - After: The `rpId` now matches the domain you use to access the API (including custom domains), consistent with the sign-in experience.

- Updated dependencies [ad4f9d6abf]
- Updated dependencies [5da6792d40]
- Updated dependencies [147f257503]
- Updated dependencies [1fb8593659]
- Updated dependencies [0ef4260e34]
  - @logto/experience@1.16.0
  - @logto/schemas@1.32.0
  - @logto/connector-kit@4.6.0
  - @logto/phrases-experience@1.12.0
  - @logto/console@1.29.0
  - @logto/phrases@1.21.0
  - @logto/cli@1.32.0
  - @logto/demo-app@1.5.0

## 1.31.0

### Minor Changes

- 316840062e: Add PBKDF2 support for legacy password verification

  Added support for PBKDF2 (Password-Based Key Derivation Function 2) algorithm in legacy password verification. This enhancement allows the system to properly verify passwords that were hashed using PBKDF2 methods, improving compatibility with existing password systems during migration.

  Example usage for user migration with PBKDF2-hashed passwords:

  ```json
  {
    "username": "john_doe",
    "primaryEmail": "john.doe@example.com",
    "passwordAlgorithm": "Legacy",
    "passwordDigest": "[\"pbkdf2\", [\"mySalt123\", \"1000\", \"20\", \"sha512\", \"@\"], \"c465f66c6ac481a7a17e9ed5b4e2e7e7288d892f12bf1c95c140901e9a70436e\"]"
  }
  ```

  Where the arguments are:

  - `salt`: user-defined salt value
  - `iterations`: number of iterations (e.g., 1000)
  - `keylen`: key length (e.g., 20)
  - `digest`: hash algorithm (e.g., 'sha512')
  - `@`: placeholder for the input password

- bb385eb15d: add a new feature for collecting user profile on new user registration

  You can now collect user profile information on the last step of your registration flow.

  ### Getting started

  1. In Console: `Sign-in Experience > Collect user profile`. Add your profile fields:

     - Use built-in basics (Name, Gender, Birthdate, Address, …); or
     - Create custom fields (choose type, label, validation rules, required, etc.).

  2. Drag & drop to reorder fields in the list; the order reflects in the form.
  3. Test by signing up a new user in the demo app; a "Tell us about yourself" step will appear with your fields.
  4. Registration completes only after all required fields are filled.

  Check out our [docs](https://docs.logto.io/end-user-flows/collect-user-profile) for more details.

### Patch Changes

- Updated dependencies [8ae82d585e]
- Updated dependencies [bb385eb15d]
  - @logto/phrases-experience@1.11.0
  - @logto/phrases@1.20.0
  - @logto/experience@1.15.0
  - @logto/console@1.28.0
  - @logto/schemas@1.31.0
  - @logto/demo-app@1.5.0
  - @logto/cli@1.31.0

## 1.30.1

### Patch Changes

- Updated dependencies [4cc321dbb]
  - @logto/core-kit@2.6.1
  - @logto/cli@1.30.1
  - @logto/console@1.27.0
  - @logto/demo-app@1.5.0
  - @logto/experience@1.14.0
  - @logto/phrases-experience@1.10.1
  - @logto/schemas@1.30.1

## 1.30.0

### Minor Changes

- 34964af46: feat: support custom scope in the social verification API

  This change allows developers to specify a custom `scope` parameter in the user account social verification API. If a scope is provided, it will be used to generate the authorization URI; otherwise, the default scope configured in the connector will be used.

  - Affected endpoints:
    - `POST /api/verifications/social`

- 289ab5119: add totp and backup code via account api

  Users can now add TOTP and backup code via Account API.

  The endpoints are:

  - `POST /api/my-account/mfa-verifications/totp-secret/generate`: Generate a TOTP secret.
  - `POST /api/my-account/mfa-verifications/backup-codes/generate`: Generate backup codes.
  - `POST /api/my-account/mfa-verifications`: Add a TOTP or backup code using the generated secret or codes.
  - `GET /api/my-account/mfa-verifications/backup-codes`: Retrieve backup codes.

- 0343699d7: feat: introduce Logto Secret Vault and federated token set storage

  This update introduces the new [Secret vault](https://docs.logto.io/secret-vault/) feature in Logto.

  The Secret Vault is designed to securely store sensitive user data — such as access tokens, API keys, passcodes, and other confidential information. These secrets are typically used to access third-party services on behalf of users, making secure storage essential.

  With this release, federated token set storage support is added to both social and enterprise SSO connectors. When enabled, Logto will securely store the token set issued by the provider after a successful user authentication. Applications can then retrieve the access token later to access third-party APIs without requiring the user to reauthenticate.

  Supported connectors include:

  - **Social connectors**: GitHub, Google, Facebook, Standard OAuth 2.0, and Standard OIDC.
  - **Enterprise SSO connectors**: All OIDC-based SSO connectors.

  1. Enable the token storage as needed for social and enterprise SSO connectors in the Logto Console or via the Logto Management API.
  2. Once enabled, Logto will automatically store the token set issued by the provider after a successful user authentication.
  3. After the token set is stored, you can retrieve the access token via the Logto Account API for the user. This allows your application to access third-party APIs without requiring the user to reauthenticate.

  For more details, please check the [Federated token set storage](https://docs.logto.io/secret-vault/federated-token-set) documentation.

  Note:
  For OSS users, to enable the Secret Vault feature, you must set the `SECRET_VAULT_KEK` environment variable to a valid base64 enabled secret key. This key is used to encrypt and decrypt the secrets stored in the vault. For more information, please refer to the [configuration variables](https://docs.logto.io/concepts/core-service/configuration#variables) documentation.

### Patch Changes

- Updated dependencies [9a4e11cf8]
- Updated dependencies [34964af46]
- Updated dependencies [34964af46]
- Updated dependencies [0343699d7]
- Updated dependencies [0343699d7]
- Updated dependencies [3f5533080]
  - @logto/schemas@1.30.0
  - @logto/connector-kit@4.4.0
  - @logto/console@1.27.0
  - @logto/cli@1.30.0
  - @logto/demo-app@1.5.0
  - @logto/experience@1.14.0

## 1.29.0

### Minor Changes

- f2c0a05ac: added an `updated_at` field to the `user_sso_identities` table to track the last update time for each record.

  On each successfull SSO sign-in, the `updated_at` field will be set to the current timestamp. This allows for better tracking of when a user's SSO identity was authenticated and updated.

- 50d50f73b: manage WebAuthn passkeys in Account API

  You can now manage WebAuthn passkeys in Account API, including:

  1. Bind a WebAuthn passkey to the user's account through your website.
  2. Manage the passkeys in the user's account.

  We implemented [Related Origin Requests](https://passkeys.dev/docs/advanced/related-origins/) so that you can manage the WebAuthn passkeys in your website which has a different domain from the Logto's sign-in page.

  To learn more, checkout the [documentation](https://docs.logto.io/end-user-flows/account-settings/by-account-api).

- db77aad7a: feat: add user interaction details to the custom token claims context

  This update introduces a key feature that allows the storage of user interaction details in the `oidc_session_extensions` table for future reference.

  Developers can now access user interaction data associated with the current token's authentication session through the context in the custom token claims script, enabling the creation of tailored token claims.

  Key Changes:

  - Store interaction details: User interaction details are now stored in the oidc_session_extensions table, providing a historical reference for the associated authentication session.
  - Access user interaction details: In the custom token claims script, developers can retrieve user interaction details through the `context.interaction` property, allowing for the creation of dynamic and context-aware token claims. Logto will use the `sessionUid` to query the `oidc_session_extensions` table and retrieve the user interaction details.
  - Interaction Context Includes:
    - `interactionEvent`: The event that triggered the interaction, such as `SignIn`, `Register`.
    - `userId`: The unique identifier of the user involved in the interaction.
    - `verificationRecords`: An array of verification records, providing details about the verification methods used for user identification and any MFA verification if enabled.

  Example Use Case:
  Developers can read the verification records from the interaction context. If an Enterprise SSO verification record is found, they can pass the user profile from the Enterprise SSO identities as additional token claims.

  ```ts
  const ssoVerification = verifications.find((record) => record.type === 'EnterpriseSso');

  if (ssoVerification) {
    return {
      enterpriseSsoIdentityId: enterpriseSsoVerification?.enterpriseSsoUserInfo?.id,
      familyName: enterpriseSsoVerification?.enterpriseSsoUserInfo?.familyName,
    };
  }
  ```

### Patch Changes

- 269434e18: fix SAML application callback API `RelayState` parameter handling

  Previously, the `RelayState` parameter was not properly passed through in SAML authentication responses. Now when a SAML authentication response contains `RelayState`, it will be correctly included in the auto-submit form.

- 47b25473f: fix: make `access_token` optional for Azure OIDC SSO connector

  Previously, the Azure OIDC connector strictly required an access token in the token response, which caused issues with Azure B2C applications that only return ID tokens.

  This change makes the connector more flexible by:

  - Making access token optional in token response
  - Conditionally fetching user claims from userinfo endpoint only when:
    - Access token is present in the response
    - Userinfo endpoint is supported by the provider
  - Falling back to ID token claims when access token is not available

- 3cf7ee141: fix potential WebAuthn registration errors by specifying the displayName

  This is an optional field, but it's actually required by some browsers. For example, when using Chrome on Windows 11 with the "Use other devices" option (scanning QR code), an empty displayName will cause the registration to fail.

- Updated dependencies [f2c0a05ac]
- Updated dependencies [db77aad7a]
- Updated dependencies [db77aad7a]
- Updated dependencies [a9324332a]
- Updated dependencies [50d50f73b]
  - @logto/schemas@1.29.0
  - @logto/console@1.26.0
  - @logto/cli@1.29.0

## 1.28.0

### Minor Changes

- 35bbc4399: add phone number validation and parsing to ensure the correct format when updating an existing user’s primary phone number or creating a new user with a phone number
- 613305ec8: refactor: make the `userinfo_endpoint` field optional in the OIDC connector configuration to support providers like Azure AD B2C that do not expose a userinfo endpoint

  Azure AD B2C SSO applications do not provide a userinfo_endpoint in their OIDC metadata. This has been a blocker for users attempting to integrate Azure AD B2C SSO with Logto, as our current implementation strictly follows the OIDC spec and relies on the userinfo endpoint to retrieve user claims after authentication.

  - Updated the OIDC config response schema to make the userinfo_endpoint optional for OIDC based SSO providers.
  - If the `userinfo_endpoint` is missing from the provider's OIDC metadata, the system will now extract user data directly from the `id_token` claims.
  - If the `userinfo_endpoint` is present, the system will continue to retrieve user claims by calling the endpoint (existing behavior).

  `userinfo_endpoint` is a standard OIDC field that specifies the endpoint for retrieving user information. For most of the OIDC providers, this update will not affect this existing implementation. However, for Azure AD B2C, this change allows users to successfully authenticate and retrieve user claims without the need for a userinfo endpoint.

- e8df19b7e: feat: introduce email blocklist policy

  We have added a new `emailBlocklistPolicy` in the `signInExperience` settings. This policy allows you to customize the email restriction rules for all users. Once this policy is set, users will be restricted from signing up or linking their accounts with any email addresses that are against the specified blocklist.
  This feature is particularly useful for organizations that want to prevent users from signing up with personal email addresses or any other specific domains.

  Available settings include:

  - `customBlocklist`: A custom blocklist of email addresses or domains that you want to restrict.
  - `blockSubaddressing`: Restrict email subaddressing (e.g., 'user+tag@example.com').

- 494148355: refactor: enhanced user lookup by phone with phone number normalization

  In some countries, local phone numbers are often entered with a leading '0'. However, in the context of the international format this leading '0' should be stripped. E.g., +61 (0)2 1234 5678 should be normalized to +61 2 1234 5678.

  In the previous implementation, Logto did not normalize the user's phone number during the user sign-up process. Both 61021345678 and 61212345678 were considered as valid phone numbers, and we do not normalize them before storing them in the database. This could lead to confusion when users try to sign-in with their phone numbers, as they may not remember the exact format they used during sign-up. Users may also end up with different accounts for the same phone number, depending on how they entered it during sign-up.

  To address this issue, especially for legacy users, we have added a new enhenced user lookup by phone with either format (with or without leading '0') to the user sign-in process. This means that users can now sign-in with either format of their phone number, and Logto will try to match it with the one stored in the database, even if they might have different formats. This will help to reduce confusion and improve the user experience when logging in with phone numbers.

  For example:

  - If a user signs up with the phone number +61 2 1234 5678, they can now sign-in with either +61 2 1234 5678 or +61 02 1234 5678.
  - The same applies to the phone number +61 02 1234 5678, which can be used to sign-in with either +61 2 1234 5678 or +61 02 1234 5678.

  For users who might have created two different accounts with the same phone number but different formats. The lookup process will always return the one with an exact match. This means that if a user has two accounts with the same phone number but different formats, they will still be able to sign-in with either format, but they will only be able to access the account that matches the format they used during sign-up.

  For example:

  - If a user has two accounts with the phone numbers +61 2 1234 5678 and +61 02 1234 5678. They will need to sign-in to each account using the exact format they used during sign-up.

  related github issue [#7371](https://github.com/logto-io/logto/issues/7371).

### Patch Changes

- Updated dependencies [35bbc4399]
- Updated dependencies [80112708d]
- Updated dependencies [e8df19b7e]
- Updated dependencies [c1dfbfdd2]
  - @logto/experience@1.14.0
  - @logto/console@1.25.0
  - @logto/shared@3.3.0
  - @logto/schemas@1.28.0
  - @logto/cli@1.28.0

## 1.27.0

### Minor Changes

- 6fafcefef: add one-time token verification method to support magic link authentication

  You can now use the "one-time token" to compose magic links, and send them to the end user's email.
  With a magic link, one can register a new account or sign in directly to the application, without the need to enter a password, or input verification codes.

  You can also use magic link to invite users to your organizations.

  ### Example API request to create a one-time token

  ```bash
  POST /api/one-time-tokens
  ```

  Request payload:

  ```jsonc
  {
    "email": "user@example.com",
    // Optional. Defaults to 600 (10 mins).
    "expiresIn": 3600,
    // Optional. User will be provisioned to the specified organizations upon successful verification.
    "context": {
      "jitOrganizationIds": ["your-org-id"],
    },
  }
  ```

  ### Compose your magic link

  After you get the one-time token, you can compose a magic link and send it to the end user's email address. The magic link should at least contain the token and the user email as parameters, and should navigate to a landing page in your own application. E.g. `https://yourapp.com/landing-page`.

  Here's a simple example of what the magic link may look like:

  ```http
  https://yourapp.com/landing-page?token=YHwbXSXxQfL02IoxFqr1hGvkB13uTqcd&email=user@example.com
  ```

  Refer to [our docs](https://docs.logto.io/docs/end-user-flows/one-time-token) for more details.

- e69ea0373: feat: support custom identifier lockout (sentinel) settings

  We have introduced a new field, `sentinelPolicy`, in the `signInExperience` settings. This field allows customization of lockout settings for identifiers in your Logto application. By default, it is set to an empty object, which means the default lockout policy will apply. The properties of the new field are as follows:

  ```ts
  type SentinelPolicy = {
    maxAttempts?: number;
    lockoutDuration?: number;
  };
  ```

  1. Maximum failed attempts:

     - This limits the number of consecutive failed authentication attempts per identifier within an hour. If the limit is exceeded, the identifier will be temporarily locked out.
     - Default Value: 100

  2. Lockout duration (minutes):

     - This specifies the period during which all authentication attempts for the given identifier are blocked after exceeding the maximum failed attempts.
     - Default Value: 60 minutes

  3. Manual unblock:

     A new API endpoint has been introduced to manually unblock a specified list of identifiers. This feature is useful for administrators to unlock users who have been temporarily locked out due to exceeding the maximum failed attempts.

     Endpoint: `POST /api/sentinel-activities/delete`

     This endpoint allows for the bulk deletion of all sentinel activities within an hour in the database based on the provided identifiers, effectively unblocking them.

- 2961d355d: bump node version to ^22.14.0
- 0a76f3389: add captcha bot protection

  You can now enable CAPTCHA bot protection for your sign-in experience with providers like Google reCAPTCHA enterprise and Cloudflare Turnstile.

  To enable CAPTCHA bot protection, you need to:

  1. Go to Console > Security > CAPTCHA > Bot protection.
  2. Select the CAPTCHA provider you want to use.
  3. Configure the CAPTCHA provider.
  4. Save the settings.
  5. Enable CAPTCHA in the Security page.

  Then take a preview of your sign-in experience to see the CAPTCHA in action.

### Patch Changes

- f41938257: respond 404 for non-existing paths in `/assets`

  Our single-page application proxy now responds with a 404 for non-existing paths in `/assets` instead of falling back to the `index.html` file.

  This prevents the browser and CDN from caching the `index.html` file for non-existing paths in `/assets`, which can lead to confusion and unexpected behavior.
  Since the `/assets` path is used only for static assets, it is safe and improves the user experience.

- 7dbcedaa1: move password encyption to separate worker thread

  This update refactors the password encryption process by moving it to a separate Node.js worker thread. The Argon2i encryption method, known for its resource-intensive and time-consuming nature, is now handled in a dedicated worker. This change aims to prevent the encryption process from blocking other requests, thereby improving the overall performance and responsiveness of the application.

- cfedfb306: clean up legacy experience package

  The migration to the new experience package is now complete, offering improved flexibility and maintainability through our Experience API. (see release [1.26.0](https://github.com/logto-io/logto/releases/tag/v1.26.0) for more details)

  Key updates:

  - Removed feature flags and migration-related logic
  - Cleaned up transitional code used during gradual rollout
  - Deprecated and removed `@logto/experience-legacy` package
  - Fully adopted `@logto/experience` package with Experience API for all user interactions

  This marks the completion of our authentication UI modernization, providing a more maintainable and extensible foundation for future enhancements.

- Updated dependencies [6fafcefef]
- Updated dependencies [e69ea0373]
- Updated dependencies [2961d355d]
- Updated dependencies [0a76f3389]
- Updated dependencies [83e7be741]
- Updated dependencies [e69ea0373]
- Updated dependencies [e69ea0373]
  - @logto/experience@1.13.0
  - @logto/schemas@1.27.0
  - @logto/connector-kit@4.3.0
  - @logto/language-kit@1.2.0
  - @logto/phrases-experience@1.10.0
  - @logto/core-kit@2.6.0
  - @logto/app-insights@2.1.0
  - @logto/demo-app@1.5.0
  - @logto/console@1.24.0
  - @logto/phrases@1.19.0
  - @logto/shared@3.2.0
  - @logto/cli@1.27.0

## 1.26.0

### Minor Changes

- 13d04d776: feat: support multiple sign-up identifiers in sign-in experience

  ## New update

  Introduces a new optional field, `secondaryIdentifiers`, to the sign-in experience sign-up settings. This enhancement allows developers to specify multiple required user identifiers during the user sign-up process. Available options include `email`, `phone`, `username` and `emailOrPhone`.

  ### Explanation of the difference between `signUp.identifiers` and new `signUp.secondaryIdentifiers`

  The existing `signUp.identifiers` field represents the sign-up identifiers enabled for user sign-up and is an array type. In this legacy setup, if multiple identifiers are provided, users can complete the sign-up process using any one of them. The only multi-value case allowed is `[email, phone]`, which signifies that users can provide either an email or a phone number.

  To enhance flexibility and support multiple required sign-up identifiers, the existing `signUp.identifiers` field does not suffice. To maintain backward compatibility with existing data, we have introduced this new `secondaryIdentifiers` field.

  Unlike the `signUp.identifiers` field, the `signUp.secondaryIdentifiers` array follows an `AND` logic, meaning that all elements listed in this field are required during the sign-up process, in addition to the primary identifiers. This new field also accommodates the `emailOrPhone` case by defining an exclusive `emailOrPhone` value type, which indicates that either a phone number or an email address must be provided.

  In summary, while `identifiers` allows for optional selection among email and phone, `secondaryIdentifiers` enforces mandatory inclusion of all specified identifiers.

  ### Examples

  1. `username` as the primary identifier. In addition, user will be required to provide a verified `email` and `phone number` during the sign-up process.

  ```json
  {
    "identifiers": ["username"],
    "secondaryIdentifiers": [
      {
        "type": "email",
        "verify": true
      },
      {
        "type": "phone",
        "verify": true
      }
    ],
    "verify": true,
    "password": true
  }
  ```

  2. `username` as the primary identifier. In addition, user will be required to provide either a verified `email` or `phone number` during the sign-up process.

  ```json
  {
    "identifiers": ["username"],
    "secondaryIdentifiers": [
      {
        "type": "emailOrPhone",
        "verify": true
      }
    ],
    "verify": true,
    "password": true
  }
  ```

  3. `email` or `phone number` as the primary identifier. In addition, user will be required to provide a `username` during the sign-up process.

  ```json
  {
    "identifiers": ["email", "phone"],
    "secondaryIdentifiers": [
      {
        "type": "username",
        "verify": true
      }
    ],
    "verify": true,
    "password": false
  }
  ```

  ### Sign-in experience settings

  - `@logto/core`: Update the `/api/sign-in-experience` endpoint to support the new `secondaryIdentifiers` field in the sign-up settings.
  - `@logto/console`: Replace the sign-up identifier single selector with a multi-selector to support multiple sign-up identifiers. The order of the identifiers can be rearranged by dragging and dropping the items in the list. The first item in the list will be considered the primary identifier and stored in the `signUp.identifiers` field, while the rest will be stored in the `signUp.secondaryIdentifiers` field.

  ### End-user experience

  The sign-up flow is now split into two stages:

  - Primary identifiers (`signUp.identifiers`) are collected in the first-screen registration screen.
  - Secondary identifiers (`signUp.secondaryIdentifiers`) are requested in subsequent steps after the primary registration has been submitted.

  ## Other refactors

  We have fully decoupled the sign-up identifier settings from the sign-in methods. Developers can now require as many user identifiers as needed during the sign-up process without impacting the sign-in process.

  The following restrictions on sign-in and sign-up settings have been removed:

  1. Password requirement is now optional when `username` is configured as a sign-up identifier. However, users without passwords cannot sign in using username authentication.
  2. Removed the constraint requiring sign-up identifiers to be enabled as sign-in methods.
  3. Removed the requirement for password verification across all sign-in methods when password is enabled for sign-up.

- 3594e1316: refactor: switch to `@logto/experience` package with latest [Experience API](https://openapi.logto.io/group/endpoint-experience)

  In this release, we have transitioned the user sign-in experience from the legacy `@logto/experience-legacy` package to the latest `@logto/experience` package. This change fully adopts our new [Experience API](https://openapi.logto.io/group/endpoint-experience), enhancing the underlying architecture while maintaining the same user experience.

  - Package update: The user sign-in experience now utilizes the `@logto/experience` package by default.
    API Transition: The new package leverages our latest [Experience API](https://openapi.logto.io/group/endpoint-experience).
  - No feature changes: Users will notice no changes in functionality or experience compared to the previous implementation.

### Patch Changes

- 7b342f7ef: remove `client_id` from OIDC SSO connector's token request body for better compatibility

  This updates addresses an issue with client authentication methods in the token request process. Previously, the `client_id` was included in the request body while also using the authentication header for client credentials authentication.

  This dual method of client authentication can lead to errors with certain OIDC providers, such as Okta, which only support one authentication method at a time.

  ### Key changes

  Removal of `client_id` from request body: The `client_id` parameter has been removed from the token request body. According to the [OAuth 2.0 specification](https://datatracker.ietf.org/doc/html/rfc6749#section-4.1.3), `client_id` in the body is required only for public clients.

- eb802f4c4: remove multiple sign-in experience settings restrictions

  For better customization flexibility, we have removed following restrictions in the sign-in experience "sign-in and sign-up" settings:

  1. The `password` field in sign-up settings is no longer required when username is set as the sign-up identifier. Developers may request a username without requiring a password during the sign-up process.

  Note: If username is the only sign-up identifier, users without a password will not be able to sign in. Developers or administrators should carefully configure the sign-up and sign-in settings to ensure a smooth user experience.

  Users can still set password via [account API](https://docs.logto.io/end-user-flows/account-settings/by-account-api) after sign-up.

  2. The requirement that all sign-up identifiers must also be enabled as sign-in identifiers has been removed.

- Updated dependencies [13d04d776]
- Updated dependencies [dc13cc73d]
- Updated dependencies [5da01bc47]
  - @logto/schemas@1.26.0
  - @logto/console@1.23.0
  - @logto/experience@1.12.0
  - @logto/language-kit@1.1.3
  - @logto/cli@1.26.0

## 1.25.0

### Minor Changes

- 1c7bdf9ba: add legacy password type supporting custom hasing function, credits @fre2d0m

  You can now set the type of `password_encryption_method` to `legacy`, and store info with a JSON string format (containing a hash algorithm, arguments, and an encrypted password) in the `password_encrypted` field. By doing this, you can use any hash algorithm supported by Node.js, this is useful when migrating from other password hash algorithms, especially for the ones that include salt.

  The format of the JSON string is as follows:

  ```json
  ["hash_algorithm", ["argument1", "argument2", ...], "expected_hashed_value"]
  ```

  And you can use `@` as the input password in the arguments.

  For example, if you are using SHA256 with a salt, you can store the password in the following format:

  ```json
  ["sha256", ["salt123", "@"], "c465f66c6ac481a7a17e9ed5b4e2e7e7288d892f12bf1c95c140901e9a70436e"]
  ```

  Then when the user uses the password (`password123`), the `legacyVerify` function will use the `sha256` algorithm with the `salt123` and the input password to verify the password.

  In this case, `salt123` is the first argument, `@` is the input password, then the following code will be executed:

  ```ts
  const hash = crypto.createHash('sha256');
  hash.update('salt123' + 'password123');
  const expectedHashedValue = hash.digest('hex');
  ```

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

- 03ea1f96c: pass additional context variables to email templates

  Enhanced email template customization by introducing additional context variables that developers can utilize in message templates. These new variables provide deeper contextual information about the authentication workflow, enabling more personalized and scenario-specific email content.

  - user: `UserInfo` - Contains basic user profile data (name, primaryEmail, etc.) for personalization
  - application: `ApplicationInfo` - Contains basic application-specific data (name, logo, etc.) for personalization
  - organization: `OrganizationInfo` - Contains basic organization-specific data (name, logo, etc.) for personalization
  - inviter: `UserInfo` - Contains basic inviter profile data (name, primaryEmail, etc.) for personalization

  | usageType                | Scenario                                                                                                                                                                                                                                                                                                                                                                      | Variables                                                                             |
  | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
  | SignIn                   | Users sign in using their email and verify by entering verification code instead of entering a password.                                                                                                                                                                                                                                                                      | code: string<br/>application: `ApplicationInfo`<br/>organization?: `OrganizationInfo` |
  | Register                 | Users create an account using their email and verify it by entering a verification code sent by Logto to their email.                                                                                                                                                                                                                                                         | code: string<br/>application: `ApplicationInfo`<br/>organization?: `OrganizationInfo` |
  | ForgotPassword           | If users forget their password during login, they can choose to verify their identity using the email they've already verified with Logto.                                                                                                                                                                                                                                    | code: string<br/>application: `ApplicationInfo`<br/>organization?: `OrganizationInfo` |
  | Generic                  | This template can be used as a general backup option for various scenarios, including testing connector configurations and so on.                                                                                                                                                                                                                                             | code: string                                                                          |
  | OrganizationInvitation   | Use this template to send users an invitation link to join the organization.                                                                                                                                                                                                                                                                                                  | link: string<br/>organization: `OrganizationInfo`<br/>inviter?: `UserInfo`            |
  | UserPermissionValidation | During app usage, there may be some high-risk operations or operations with a relatively high risk level that require additional user verification, such as bank transfers, deleting resources in use, and canceling memberships. The `UserPermissionValidation` template can be used to define the content of the email verification code users receive in these situations. | code: string<br/>user: `UserInfo`<br/>application?: `ApplicationInfo`                 |
  | BindNewIdentifier        | When a user modifies their profile, they may bind an email address to their current account. In this case, the `BindNewIdentifier` template can be used to customize the content of the verification email.                                                                                                                                                                   | code: string<br/>user: `UserInfo`<br/>application?: `ApplicationInfo`                 |

  Check [Email templates](https://docs.logto.io/connectors/email-connectors/email-templates) for more information on how to use these new context variables in your email templates.

- c87424025: feat: support role names alongside role IDs in organization user role assignment/replacement with merge capability

  This update enhances organization user role management APIs to support role assignment by both names and IDs, improving integration flexibility.

  ### Updates

  - Added `organizationRoleNames` parameter to:
    - POST `/api/organizations/{id}/users/{userId}/roles` (assign roles)
    - PUT `/api/organizations/{id}/users/{userId}/roles` (replace roles)
  - Make both `organizationRoleNames` and `organizationRoleIds` optional in the above APIs
    - If both are not provided, or empty, an invalid data error will be thrown
  - Merge logic when both parameters are provided:
    - Combines roles from `organizationRoleNames` and `organizationRoleIds`
    - Automatically deduplicates entries
    - Validates all names/IDs exist before applying changes
  - Maintains backward compatibility with existing integrations using role IDs

### Patch Changes

- bca4177c6: add `AuthnStatement` to SAML app assertion response
- 20b61e05e: refactor: adjust TOTP secret length to 20 bytes

  Update the TOTP secret generation to use 20 bytes (160 bits), following the recommendation in RFC 6238 (TOTP) and RFC 4226 (HOTP).

  This aligns with the standard secret length used by most 2FA applications and provides better security while maintaining compatibility with existing TOTP validators.

  Reference:

  - RFC 6238 (TOTP) Section 5.1: https://www.rfc-editor.org/rfc/rfc6238#section-5.1
  - RFC 4226 (HOTP) Section 4, Requirement 6: https://www.rfc-editor.org/rfc/rfc4226#section-4

- f15602f19: fix: incorrect pagination behavior in organization role scopes APIs

  - Fix `/api/organization-roles/{id}/scopes` and `/api/organization-roles/{id}/resource-scopes` endpoints to:
    - Return all scopes when no pagination parameters are provided
    - Support optional pagination when query parameters are present
  - Fix Console to properly display all organization role scopes on the organization template page

- Updated dependencies [1c7bdf9ba]
- Updated dependencies [b0135bcd3]
- Updated dependencies [31adfb6ac]
  - @logto/schemas@1.25.0
  - @logto/connector-kit@4.2.0
  - @logto/console@1.22.1
  - @logto/cli@1.25.0

## 1.24.1

### Patch Changes

- e7accfdab: prevent i18n context contamination by using request-scoped instances

  This bug fix resolves a concurrency issue in i18n handling by moving from a global i18next instance to request-scoped instances.

  ### Problem

  When handling concurrent requests:

  - The shared global `i18next` instance's language was being modified via `changeLanguage()` calls.
  - This could lead to race conditions where requests might receive translations in unexpected languages.
  - Particularly problematic in multi-tenant environments with different language requirements.

  ### Solution

  - Updated `koaI18next` middleware to create a cloned i18next instance for each request.
  - Attach the request-scoped instance to Koa context (`ctx.i18n`) All subsequent middleware and handlers should now use `ctx.i18n` instead of the global `i18next` instance.
  - Maintains the global instance for initialization while preventing cross-request contamination

- a5990ec57: fixes an incorrect condition check in the verification code flow where `isNewIdentifier` was using inverted logic for email and phone comparisons.

  ### Changes

  - Corrected `isNewIdentifier` boolean logic to use `identifier.value !== user.primaryEmail` for email checks
  - Fixed phone number comparison to properly use `identifier.value !== user.primaryPhone`

  ### Impact

  This fixes a regression where:

  - Verification codes for existing emails/phones were incorrectly using the`BindNewIdentifier` template
  - New identifiers were mistakenly getting the `UserPermissionValidation` template
  - Affected both email and phone verification flows

- e11e57de8: bump dependencies for security update
- d44007faa: apply custom domain to SAML SSO and SAML applications
- Updated dependencies [096367ff5]
- Updated dependencies [28643c1f1]
- Updated dependencies [bd18da4cf]
- Updated dependencies [0b785ee0d]
- Updated dependencies [cb261024b]
- Updated dependencies [5086f4bd2]
- Updated dependencies [e11e57de8]
- Updated dependencies [d44007faa]
  - @logto/console@1.22.0
  - @logto/experience@1.11.2
  - @logto/experience-legacy@1.11.1
  - @logto/phrases@1.18.0
  - @logto/cli@1.24.1
  - @logto/connector-kit@4.1.1
  - @logto/language-kit@1.1.1
  - @logto/core-kit@2.5.4
  - @logto/app-insights@2.0.1
  - @logto/schemas@1.24.1
  - @logto/shared@3.1.4
  - @logto/demo-app@1.4.2
  - @logto/phrases-experience@1.9.1

## 1.24.0

### Minor Changes

- 1337669e1: add support on SAML applications

  Logto now supports acting as a SAML identity provider (IdP), enabling enterprise users to achieve secure Single Sign-On (SSO) through the standardized SAML protocol. Key features include:

  - Full support for SAML 2.0 protocol
  - Flexible attribute mapping configuration
  - Metadata auto-configuration support
  - Enterprise-grade encryption and signing

  [View full documentation](https://docs.logto.io/integrate-logto/saml-app) for more details.

### Patch Changes

- bf2d3007c: fix(core): trigger the `Organization.Membership.Updated` webhook when a user accepts an invitation and join an organization.

  Added a new `Organization.Membership.Accepted` webhook event in the `PUT /api/organization-invitations/{id}/status` endpoint. This event will be triggered when the organization-invitation status is updated to `accepted`, and user is added to the organization.

- Updated dependencies [1337669e1]
  - @logto/console@1.21.0
  - @logto/phrases@1.17.0
  - @logto/schemas@1.24.0
  - @logto/cli@1.24.0

## 1.23.1

### Patch Changes

- 39cef8ea4: support custom endpoint and addressing style for S3
- Updated dependencies [d2468683c]
  - @logto/experience@1.11.1
  - @logto/schemas@1.23.1
  - @logto/cli@1.23.1

## 1.23.0

### Minor Changes

- f1b1d9e95: new MFA prompt policy

  You can now cutomize the MFA prompt policy in the Console.

  First, choose if you want to enable **Require MFA**:

  - **Enable**: Users will be prompted to set up MFA during the sign-in process which cannot be skipped. If the user fails to set up MFA or deletes their MFA settings, they will be locked out of their account until they set up MFA again.
  - **Disable**: Users can skip the MFA setup process during sign-up flow.

  If you choose to **Disable**, you can choose the MFA setup prompt:

  - Do not ask users to set up MFA.
  - Ask users to set up MFA during registration (skippable, one-time prompt). **The same prompt as previous policy (UserControlled)**
  - Ask users to set up MFA on their sign-in after registration (skippable, one-time prompt)

### Patch Changes

- 239b81e31: loose redirect uri restrictions

  Logto has been following the industry best practices for OAuth2.0 and OIDC from the start. However, in the real world, there are things we cannot control, like third-party services or operation systems like Windows.

  This update relaxes restrictions on redirect URIs to allow the following:

  1. A mix of native and HTTP(S) redirect URIs. For example, a native app can now use a redirect URI like `https://example.com`.
  2. Native schemes without a period (`.`). For example, `myapp://callback` is now allowed.

  When such URIs are configured, Logto Console will display a prominent warning. This change is backward-compatible and will not affect existing applications.

  We hope this change will make it easier for you to integrate Logto with your applications.

- Updated dependencies [217858950]
- Updated dependencies [f1b1d9e95]
- Updated dependencies [239b81e31]
  - @logto/cli@1.23.0
  - @logto/experience-legacy@1.11.0
  - @logto/experience@1.11.0
  - @logto/console@1.20.0
  - @logto/phrases@1.16.0
  - @logto/schemas@1.23.0
  - @logto/core-kit@2.5.2

## 1.22.0

### Minor Changes

- 640425414: add `trustUnverifiedEmail` setting for the Microsoft EntraID OIDC SSO connector

  Since we launched the **EntraID OIDC SSO connector** we have received several feedbacks that their customer's email address can not be populated to Logto's user profile when signing up through the EntraID OIDC SSO connector.
  This is because Logto only syncs verified email addresses, meaning the `email_verified` claim must be `true` in the user info response from the OIDC provider.

  However, based on Microsoft's documentation, since the user's email address in manually managed by the organization, they are not verified guaranteed. This means that the `email_verified` claim will not be included in their user info response.

  To address this issue, we have added a new `trustUnverifiedEmail` exclusively for the Microsoft EntraID OIDC SSO connector. When this setting is enabled, Logto will trust the email address provided by the Microsoft EntraID OIDC SSO connector even if the `email_verified` claim is not included in the user info response. This will allow users to sign up and log in to Logto using their email address without any issues. Please note this may introduce a security risk as the email address is not verified by the OIDC provider. You should only enable this setting if you trust the email address provided by the Microsoft EntraID OIDC SSO connector.

  You can configure this setting in the **EntraID OIDC SSO connector** settings page in the Logto console or through the management API.

- 640425414: display support email and website info on experience error pages.

  Added support email and website info to the error pages of the experience app. E.g. when a user tries to access a page that doesn't exist, or when the social session is not found in a social callback page. This will help users to contact support easily when they encounter an error.

  You may configure the support email and website info in the sign-in experience settings page in the Logto console or through the management API.

- 7ebef18e3: add account api

  Introduce the new Account API, designed to give end users direct API access without needing to go through the Management API, here is the highlights:

  1. Direct access: The Account API empowers end users to directly access and manage their own account profile without requiring the relay of Management API.
  2. User profile and identities management: Users can fully manage their profiles and security settings, including the ability to update identity information like email, phone, and password, as well as manage social connections. MFA and SSO support are coming soon.
  3. Global access control: Admin has full, global control over access settings, can customize each fields.
  4. Seamless authorization: Authorizing is easier than ever! Simply use `client.getAccessToken()` to obtain an opaque access token for OP (Logto), and attach it to the Authorization header as `Bearer <access_token>`.

  ## Get started

  > ![Note]
  > Go to the [Logto Docs](https://bump.sh/logto/doc/logto-user-api) to find full API reference.

  1. Use `/api/account-center` endpoint to enable the feature, for security reason, it is disabled by default. And set fields permission for each field.
  2. Use `client.getAccessToken()` to get the access token.
  3. Attach the access token to the Authorization header of your request, and start interacting with the Account API directly from the frontend.
  4. You may need to setup `logto-verification-id` header as an additional verification for some requests related to identity verification.

  ## What you can do with Account API

  1. Get user account profile
  2. Update basic information including name, avatar, username and other profile information
  3. Update password
  4. Update primary email
  5. Update primary phone
  6. Manage social identities

- 640425414: add unknown session redirect url in the sign-in experience settings

  In certain cases, Logto may be unable to properly identify a user’s authentication session when they land on the sign-in page. This can happen if the session has expired, if the user bookmarks the sign-in URL for future access, or if they directly share the sign-in link. By default, an "unknown session" 404 error is displayed.

  To improve user experience, we have added a new `unknownSessionRedirectUrl` field in the sign-in experience settings.You can configure this field to redirect users to a custom URL when an unknown session is detected. This will help users to easily navigate to your client application or website and reinitiate the authentication process automatically.

### Patch Changes

- Updated dependencies [640425414]
- Updated dependencies [640425414]
- Updated dependencies [7ebef18e3]
- Updated dependencies [640425414]
  - @logto/console@1.19.0
  - @logto/phrases@1.15.0
  - @logto/experience@1.10.0
  - @logto/experience-legacy@1.10.0
  - @logto/phrases-experience@1.9.0
  - @logto/schemas@1.22.0
  - @logto/connector-kit@4.1.0
  - @logto/cli@1.22.0

## 1.21.0

### Minor Changes

- eae1c30e2: add GatewayAPI SMS connector

### Patch Changes

- bc2a0ac03: add environment variable to override default database connection timeout

  By default, out database connection timeout is set to 5 seconds, which might not be enough for some network conditions. This change allows users to override the default value by setting the `DATABASE_CONNECTION_TIMEOUT` environment variable.

- 3c993d59c: fix an issue that prevent mp4 video from playing in custom sign-in pages on Safari browser

  Safari browser uses range request to fetch video data, but it was not supported by the `koa-serve-custom-ui-assets` middleware in core. This prevents our users who want to build custom sign-in pages with video background. In order to fix this, we need to partially read the video file stream based on the `range` request header, and set proper response headers and status code (206).

- Updated dependencies [bc2a0ac03]
- Updated dependencies [3c993d59c]
- Updated dependencies [5bb937505]
  - @logto/shared@3.1.2
  - @logto/phrases@1.14.1
  - @logto/console@1.18.1
  - @logto/schemas@1.21.0
  - @logto/cli@1.21.0

## 1.20.0

### Minor Changes

- e0326c96c: Add personal access token (PAT)

  Personal access tokens (PATs) provide a secure way for users to grant access tokens without using their credentials and interactive sign-in.

  You can create a PAT by going to the user's detail page in Console or using the Management API `POST /users/:userId/personal-access-tokens`.

  To use a PAT, call the token exchange endpoint `POST /oidc/token` with the following parameters:

  1. `grant_type`: REQUIRED. The value of this parameter must be `urn:ietf:params:oauth:grant-type:token-exchange` indicates that a token exchange is being performed.
  2. `resource`: OPTIONAL. The resource indicator, the same as other token requests.
  3. `scope`: OPTIONAL. The requested scopes, the same as other token requests.
  4. `subject_token`: REQUIRED. The user's PAT.
  5. `subject_token_type`: REQUIRED. The type of the security token provided in the `subject_token` parameter. The value of this parameter must be `urn:logto:token-type:personal_access_token`.
  6. `client_id`: REQUIRED. The client identifier of the client application that is making the request, the returned access token will contain this client_id claim.

  And the response will be a JSON object with the following properties:

  1. `access_token`: REQUIRED. The access token of the user, which is the same as other token requests like `authorization_code` or `refresh_token`.
  2. `issued_token_type`: REQUIRED. The type of the issued token. The value of this parameter must be `urn:ietf:params:oauth:token-type:access_token`.
  3. `token_type`: REQUIRED. The type of the token. The value of this parameter must be `Bearer`.
  4. `expires_in`: REQUIRED. The lifetime in seconds of the access token.
  5. `scope`: OPTIONAL. The scopes of the access token.

- 3d3a22030: add support for additional first screen options

  This feature introduces new first screen options, allowing developers to customize the initial screen presented to users. In addition to the existing `sign_in` and `register` options, the following first screen choices are now supported:

  - `identifier:sign_in`: Only display specific identifier-based sign-in methods to users.
  - `identifier:register`: Only display specific identifier-based registration methods to users.
  - `reset_password`: Allow users to directly access the password reset page.
  - `single_sign_on`: Allow users to directly access the single sign-on (SSO) page.

  Example:

  ```javascript
  // Example usage (React project using React SDK)
  void signIn({
    redirectUri,
    firstScreen: 'identifier:sign_in',
    /**
     * Optional. Specifies which sign-in methods to display on the identifier sign-in page.
     * If not specified, the default sign-in experience configuration will be used.
     * This option is effective when the `firstScreen` value is `identifier:sign_in`, `identifier:register`, or `reset_password`.
     */
    identifiers: ['email', 'phone'],
  });
  ```

- 25187ef63: add support for `login_hint` parameter in sign-in method

  This feature allows you to provide a suggested identifier (email, phone, or username) for the user, improving the sign-in experience especially in scenarios where the user's identifier is known or can be inferred.

  Example:

  ```javascript
  // Example usage (React project using React SDK)
  void signIn({
    redirectUri,
    loginHint: 'user@example.com',
    firstScreen: 'signIn', // or 'register'
  });
  ```

- b837efead: add access deny method to the custom token claims script

  Introduce a new `api` parameter to the custom token claims script. This parameter is used to provide more access control context over the token exchange process.
  Use `api.denyAccess()` to reject the token exchange request. Use this method to implement your own access control logics.

  ```javascript
  const getCustomJwtClaims: async ({ api }) => {
    // Reject the token request, with a custom error message
    return api.denyAccess('Access denied');
  }
  ```

- cc346b4e0: add password policy checking api

  Add `POST /api/sign-in-exp/default/check-password` API to check if the password meets the password policy configured in the default sign-in experience. A user ID is required for this API if rejects user info is enabled in the password policy.

  Here's a non-normative example of the request and response:

  ```http
  POST /api/sign-in-exp/default/check-password
  Content-Type: application/json

  {
    "password": "123",
    "userId": "some-user-id"
  }
  ```

  ```http
  400 Bad Request
  Content-Type: application/json

  {
    "result": false,
    "issues": [
      { "code": "password_rejected.too_short" },
      { "code": "password_rejected.character_types" },
      { "code": "password_rejected.restricted.sequence" }
    ]
  }
  ```

### Patch Changes

- a748fc85b: fix: add `hasPassword` field to user API response
- fae8725a4: improve RTL language support
- 6951e3157: introduce new `parse_error` query parameter flag. The value of `parse_error` can only be `false`.

  By default, Logto returns the parsed error code and error description in all the `RequestError` error responses. This is to ensure the error responses are consistent and easy to understand.

  However, when integrating Logto with Google OAuth, the error response body containing `code` will be rejected by Google. `code` is considered as a reserved OIDC key, can't be used as the error code key in the error response body.

  To workaround this, we add a new `parse_error` query parameter flag. When parsing the OIDC error body, if the `parse_error` is set to false, only oidc error body will be returned.

  example:

  ```curl
  curl -X POST "http://localhost:3001/oidc/token?parse_error=false"
  ```

  ```json
  {
    "error": "invalid_grant",
    "error_description": "Invalid value for parameter 'code': 'invalid_code'."
  }
  ```

- 5aab7c01b: prevent user registration and profile fulfillment with SSO-only email domains

  Emails associated with SSO-enabled domains should only be used through the SSO authentication process.

  Bug fix:

  - Creating a new user with a verification record that contains an SSO-only email domain should return a 422 `RequestError` with the error code `session.sso_required`.
  - Updating a user profile with an SSO-only email domain should return a 422 `RequestError` with the error code `session.sso_required`.

- Updated dependencies [f150a67d5]
- Updated dependencies [ee1947ac4]
- Updated dependencies [baa8577c4]
- Updated dependencies [ff6b304ba]
- Updated dependencies [e0326c96c]
- Updated dependencies [3d3a22030]
- Updated dependencies [25187ef63]
- Updated dependencies [479d5895a]
- Updated dependencies [262661677]
- Updated dependencies [3b9714b99]
- Updated dependencies [ab90f43db]
- Updated dependencies [fae8725a4]
- Updated dependencies [0183d0c33]
- Updated dependencies [b837efead]
- Updated dependencies [53060c203]
  - @logto/console@1.18.0
  - @logto/phrases@1.14.0
  - @logto/experience@1.9.0
  - @logto/schemas@1.20.0
  - @logto/experience-legacy@1.9.0
  - @logto/demo-app@1.4.1
  - @logto/cli@1.20.0
  - @logto/phrases-experience@1.8.0

## 1.19.0

### Minor Changes

- 6477c6dee: add `custom_data` to applications

  Introduce a new property `custom_data` to the `Application` schema. This property is an arbitrary object that can be used to store custom data for an application.

  Added a new API to update the custom data of an application:

  - `PATCH /applications/:applicationId/custom-data`

- 3a839f6d6: support organization logo and sign-in experience override

  Now it's able to set light and dark logos for organizations. You can upload the logos in the organization settings page.

  Also, it's possible to override the sign-in experience logo from an organization. Simply add the `organization_id` parameter to the authentication request. In most Logto SDKs, it can be done by using the `extraParams` field in the `signIn` method.

  For example, in the JavaScript SDK:

  ```ts
  import LogtoClient from '@logto/client';

  const logtoClient = new LogtoClient(/* your configuration */);

  logtoClient.signIn({
    redirectUri: 'https://your-app.com/callback',
    extraParams: {
      organization_id: '<organization-id>',
    },
  });
  ```

  The value `<organization-id>` can be found in the organization settings page.

  If you could not find the `extraParams` field in the SDK you are using, please let us know.

- 62f5e5e0c: support app-level branding

  You can now set logos, favicons, and colors for your app. These settings will be used in the sign-in experience when the app initiates the authentication flow. For apps that have no branding settings, the omni sign-in experience branding will be used.

  If `organization_id` is provided in the authentication request, the app-level branding settings will be overridden by the organization's branding settings, if available.

- 18c8fdf01: implement token exchange for user impersonation

  Added support for user impersonation via token exchange:

  1. New endpoint: `POST /subject-tokens` (Management API)
     - Request body: `{ "userId": "<user-id>" }`
     - Returns a subject token
  2. Enhanced `POST /oidc/token` endpoint (OIDC API)
     - Supports new grant type: `urn:ietf:params:oauth:grant-type:token-exchange`
     - Request body:
       ```json
       {
         "grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
         "subject_token": "<subject-token>",
         "subject_token_type": "urn:ietf:params:oauth:token-type:access_token",
         "client_id": "<client-id>"
       }
       ```
     - Returns an impersonated access token

  Refer to documentation for usage examples and the [Token Exchange RFC](https://tools.ietf.org/html/rfc8693) for more details.

- d203c8d2f: support experience data server-side rendering

  Logto now injects the sign-in experience settings and phrases into the `index.html` file for better first-screen performance. The experience app will still fetch the settings and phrases from the server if:

  - The server didn't inject the settings and phrases.
  - The parameters in the URL are different from server-rendered data.

- b188bb161: support multiple app secrets with expiration

  Now secure apps (machine-to-machine, traditional web, Protected) can have multiple app secrets with expiration. This allows for secret rotation and provides an even safer experience.

  To manage your application secrets, go to Logto Console -> Applications -> Application Details -> Endpoints & Credentials.

  We've also added a set of Management APIs (`/api/applications/{id}/secrets`) for this purpose.

  > [!Important]
  > You can still use existing app secrets for client authentication, but it is recommended to delete the old ones and create new secrets with expiration for enhanced security.

- b91ec0cd6: update the jsonb field update mode from `merge` to `replace` for the `PATCH /application/:id` endpoint.
  remove the `deepPartial` statement from the `PATCH /application/:id` endpoint payload guard.

  For all the jsonb typed fields in the application entity, the update mode is now `replace` instead of `merge`. This means that when you send a `PATCH` request to update an application, the jsonb fields will be replaced with the new values instead of merging them.

  This change is to make the request behavior more strict aligned with the restful API principles for a `PATCH` request.

- d56bc2f73: add support for new password digest algorithm argon2d and argon2id

  In `POST /users`, the `passwordAlgorithm` field now accepts `Argon2d` and `Argon2id`.

  Users with those algorithms will be migrated to `Argon2i` upon succussful sign in.

- 510f681fa: use tsup for building

  We've updated some of the packages to use `tsup` for building. This will make the build process faster, and should not affect the functionality of the packages.

  Use minor version bump to catch your attention.

### Patch Changes

- 84f7e13a2: use native OpenAPI OAuth 2 security schema

  The built-in OpenAPI OAuth 2 security schema is now used instead of the custom HTTP header-based security schema. This change improves compatibility with OpenAPI tools and libraries that support OAuth 2.

- f76252e0d: fix the status code 404 error in webhook events payload

  Impact webhook events:

  - `Role.Scopes.Updated`
  - `Organizations.Membership.Updates`

  Issue: These webhook event payloads were returning a API response status code of 404 when the webhook was triggered.
  Expected: A status code of 200 should be returned, as we only trigger the webhook when the request is successful.
  Fix: All webhook event contexts should be created and inserted into the webhook pipeline after the response body and status code are properly set.

- Updated dependencies [6477c6dee]
- Updated dependencies [3aa7e57b3]
- Updated dependencies [3a839f6d6]
- Updated dependencies [b91ec0cd6]
- Updated dependencies [3a839f6d6]
- Updated dependencies [62f5e5e0c]
- Updated dependencies [d203c8d2f]
- Updated dependencies [2d0502a42]
- Updated dependencies [3bf756f2b]
- Updated dependencies [b188bb161]
- Updated dependencies [62f5e5e0c]
- Updated dependencies [d56bc2f73]
- Updated dependencies [510f681fa]
  - @logto/schemas@1.19.0
  - @logto/console@1.17.0
  - @logto/experience@1.8.0
  - @logto/phrases@1.13.0
  - @logto/demo-app@1.4.0
  - @logto/cli@1.19.0

## 1.18.0

### Minor Changes

- 942780fcf: support Google One Tap

  - core: `GET /api/.well-known/sign-in-exp` now returns `googleOneTap` field with the configuration when available
  - core: add Google Sign-In (GSI) url to the security headers
  - core: verify Google One Tap CSRF token in `verifySocialIdentity()`
  - phrases: add Google One Tap phrases
  - schemas: migrate sign-in experience types from core to schemas

- 754d0e134: pagination is now optional for `GET /api/organizations/:id/users/:userId/roles`

  The default pagination is now removed. This isn't considered a breaking change, but we marked it as minor to get your attention.

- 87615d58c: support machine-to-machine apps for organizations

  This feature allows machine-to-machine apps to be associated with organizations, and be assigned with organization roles.

  ### Console

  - Add a new "machine-to-machine" type to organization roles. All existing roles are now "user" type.
  - You can manage machine-to-machine apps in the organization details page -> Machine-to-machine apps section.
  - You can view the associated organizations in the machine-to-machine app details page.

  ### OpenID Connect grant

  The `client_credentials` grant type is now supported for organizations. You can use this grant type to obtain an access token for an organization.

  ### Management API

  A set of new endpoints are added to the Management API:

  - `/api/organizations/{id}/applications` to manage machine-to-machine apps.
  - `/api/organizations/{id}/applications/{applicationId}` to manage a specific machine-to-machine app in an organization.
  - `/api/applications/{id}/organizations` to view the associated organizations of a machine-to-machine app.

- 061a30a87: support agree to terms polices for Logto’s sign-in experiences

  - Automatic: Users automatically agree to terms by continuing to use the service
  - ManualRegistrationOnly: Users must agree to terms by checking a box during registration, and don't need to agree when signing in
  - Manual: Users must agree to terms by checking a box during registration or signing in

- ef21c7a99: support per-organization multi-factor authentication requirement

  An organization can now require its member to have multi-factor authentication (MFA) configured. If an organization has this requirement and a member does not have MFA configured, the member will not be able to fetch the organization access token.

- b52609a1e: add `hasPassword` to custom JWT user context
- efa884c40: feature: just-in-time user provisioning for organizations

  This feature allows users to automatically join the organization and be assigned roles upon their first sign-in through some authentication methods. You can set requirements to meet for just-in-time provisioning.

  ### Email domains

  New users will automatically join organizations with just-in-time provisioning if they:

  - Sign up with verified email addresses, or;
  - Use social sign-in with verified email addresses.

  This applies to organizations that have the same email domain configured.

  To enable this feature, you can add email domain via the Management API or the Logto Console:

  - We added the following new endpoints to the Management API:
    - `GET /organizations/{organizationId}/jit/email-domains`
    - `POST /organizations/{organizationId}/jit/email-domains`
    - `PUT /organizations/{organizationId}/jit/email-domains`
    - `DELETE /organizations/{organizationId}/jit/email-domains/{emailDomain}`
  - In the Logto Console, you can manage email domains in the organization details page -> "Just-in-time provisioning" section.

  ### SSO connectors

  New or existing users signing in through enterprise SSO for the first time will automatically join organizations that have just-in-time provisioning configured for the SSO connector.

  To enable this feature, you can add SSO connectors via the Management API or the Logto Console:

  - We added the following new endpoints to the Management API:
    - `GET /organizations/{organizationId}/jit/sso-connectors`
    - `POST /organizations/{organizationId}/jit/sso-connectors`
    - `PUT /organizations/{organizationId}/jit/sso-connectors`
    - `DELETE /organizations/{organizationId}/jit/sso-connectors/{ssoConnectorId}`
  - In the Logto Console, you can manage SSO connectors in the organization details page -> "Just-in-time provisioning" section.

  ### Default organization roles

  You can also configure the default roles for users provisioned via this feature. The default roles will be assigned to the user when they are provisioned.

  To enable this feature, you can set the default roles via the Management API or the Logto Console:

  - We added the following new endpoints to the Management API:
    - `GET /organizations/{organizationId}/jit/roles`
    - `POST /organizations/{organizationId}/jit/roles`
    - `PUT /organizations/{organizationId}/jit/roles`
    - `DELETE /organizations/{organizationId}/jit/roles/{organizationRoleId}`
  - In the Logto Console, you can manage default roles in the organization details page -> "Just-in-time provisioning" section.

- b50ba0b7e: enable backchannel logout support

  Enable the support of [OpenID Connect Back-Channel Logout 1.0](https://openid.net/specs/openid-connect-backchannel-1_0.html).

  To register for backchannel logout, navigate to the application details page in the Logto Console and locate the "Backchannel logout" section. Enter the backchannel logout URL of your RP and click "Save".

  You can also enable session requirements for backchannel logout. When enabled, Logto will include the `sid` claim in the logout token.

  For programmatic registration, you can set the `backchannelLogoutUri` and `backchannelLogoutSessionRequired` properties in the application `oidcClientMetadata` object.

### Patch Changes

- d60f6ce48: build `operationId` for Management API in OpenAPI response (credit to @mostafa)

  As per [the specification](https://swagger.io/docs/specification/paths-and-operations/):

  > `operationId` is an optional unique string used to identify an operation. If provided, these IDs must be unique among all operations described in your API.

  This greatly simplifies the creation of client SDKs in different languages, because it generates more meaningful function names instead of auto-generated ones, like the following examples:

  ```diff
  - org, _, err := s.Client.OrganizationsAPI.ApiOrganizationsIdGet(ctx, req.GetId()).Execute()
  + org, _, err := s.Client.OrganizationsAPI.GetOrganization(ctx, req.GetId()).Execute()
  ```

  ```diff
  - users, _, err := s.Client.OrganizationsAPI.ApiOrganizationsIdUsersGet(ctx, req.GetId()).Execute()
  + users, _, err := s.Client.OrganizationsAPI.ListOrganizationUsers(ctx, req.GetId()).Execute()
  ```

- 7a279be1f: add user detail data payload to the `User.Deleted` webhook event
- d51e839cd: fix OpenAPI schema returned by the `GET /api/swagger.json` endpoint

  1. The `:` character is invalid in parameter names, such as `organizationId:root`. These characters have been replaced with `-`.
  2. The `tenantId` parameter of the `/api/.well-known/endpoints/{tenantId}` route was missing from the generated OpenAPI spec document, resulting in validation errors. This has been fixed.

- Updated dependencies [6308ee185]
- Updated dependencies [15953609b]
- Updated dependencies [6308ee185]
- Updated dependencies [eacec10ac]
- Updated dependencies [942780fcf]
- Updated dependencies [f78b1768e]
- Updated dependencies [87615d58c]
- Updated dependencies [9f33d997b]
- Updated dependencies [06ef19905]
- Updated dependencies [061a30a87]
- Updated dependencies [ead51e555]
- Updated dependencies [af44e87eb]
- Updated dependencies [ef21c7a99]
- Updated dependencies [136320584]
- Updated dependencies [0ef712e4e]
- Updated dependencies [50c35a214]
- Updated dependencies [15953609b]
- Updated dependencies [b52609a1e]
- Updated dependencies [efa884c40]
- Updated dependencies [b50ba0b7e]
- Updated dependencies [d81e13d21]
  - @logto/connector-kit@4.0.0
  - @logto/console@1.16.0
  - @logto/phrases@1.12.0
  - @logto/schemas@1.18.0
  - @logto/demo-app@1.3.0
  - @logto/phrases-experience@1.7.0
  - @logto/experience@1.7.0
  - @logto/cli@1.18.0

## 1.17.0

### Minor Changes

- b5104d8c1: add new webhook events

  We introduce a new event type `DataHook` to unlock a series of events that can be triggered by data updates (mostly Management API):

  - User.Created
  - User.Deleted
  - User.Data.Updated
  - User.SuspensionStatus.Updated
  - Role.Created
  - Role.Deleted
  - Role.Data.Updated
  - Role.Scopes.Updated
  - Scope.Created
  - Scope.Deleted
  - Scope.Data.Updated
  - Organization.Created
  - Organization.Deleted
  - Organization.Data.Updated
  - Organization.Membership.Updated
  - OrganizationRole.Created
  - OrganizationRole.Deleted
  - OrganizationRole.Data.Updated
  - OrganizationRole.Scopes.Updated
  - OrganizationScope.Created
  - OrganizationScope.Deleted
  - OrganizationScope.Data.Updated

  DataHook events are triggered when the data associated with the event is updated via management API request or user interaction actions.

  ### Management API triggered events

  | API endpoint                                               | Event                                                       |
  | ---------------------------------------------------------- | ----------------------------------------------------------- |
  | POST /users                                                | User.Created                                                |
  | DELETE /users/:userId                                      | User.Deleted                                                |
  | PATCH /users/:userId                                       | User.Data.Updated                                           |
  | PATCH /users/:userId/custom-data                           | User.Data.Updated                                           |
  | PATCH /users/:userId/profile                               | User.Data.Updated                                           |
  | PATCH /users/:userId/password                              | User.Data.Updated                                           |
  | PATCH /users/:userId/is-suspended                          | User.SuspensionStatus.Updated                               |
  | POST /roles                                                | Role.Created, (Role.Scopes.Update)                          |
  | DELETE /roles/:id                                          | Role.Deleted                                                |
  | PATCH /roles/:id                                           | Role.Data.Updated                                           |
  | POST /roles/:id/scopes                                     | Role.Scopes.Updated                                         |
  | DELETE /roles/:id/scopes/:scopeId                          | Role.Scopes.Updated                                         |
  | POST /resources/:resourceId/scopes                         | Scope.Created                                               |
  | DELETE /resources/:resourceId/scopes/:scopeId              | Scope.Deleted                                               |
  | PATCH /resources/:resourceId/scopes/:scopeId               | Scope.Data.Updated                                          |
  | POST /organizations                                        | Organization.Created                                        |
  | DELETE /organizations/:id                                  | Organization.Deleted                                        |
  | PATCH /organizations/:id                                   | Organization.Data.Updated                                   |
  | PUT /organizations/:id/users                               | Organization.Membership.Updated                             |
  | POST /organizations/:id/users                              | Organization.Membership.Updated                             |
  | DELETE /organizations/:id/users/:userId                    | Organization.Membership.Updated                             |
  | POST /organization-roles                                   | OrganizationRole.Created, (OrganizationRole.Scopes.Updated) |
  | DELETE /organization-roles/:id                             | OrganizationRole.Deleted                                    |
  | PATCH /organization-roles/:id                              | OrganizationRole.Data.Updated                               |
  | POST /organization-scopes                                  | OrganizationScope.Created                                   |
  | DELETE /organization-scopes/:id                            | OrganizationScope.Deleted                                   |
  | PATCH /organization-scopes/:id                             | OrganizationScope.Data.Updated                              |
  | PUT /organization-roles/:id/scopes                         | OrganizationRole.Scopes.Updated                             |
  | POST /organization-roles/:id/scopes                        | OrganizationRole.Scopes.Updated                             |
  | DELETE /organization-roles/:id/scopes/:organizationScopeId | OrganizationRole.Scopes.Updated                             |

  ### User interaction triggered events

  | User interaction action  | Event             |
  | ------------------------ | ----------------- |
  | User email/phone linking | User.Data.Updated |
  | User MFAs linking        | User.Data.Updated |
  | User social/SSO linking  | User.Data.Updated |
  | User password reset      | User.Data.Updated |
  | User registration        | User.Created      |

- 0c70d65c7: define new `sso_identities` user claim to the userinfo endpoint response

  - Define a new `sso_identities` user claim that will be used to store the user's SSO identities. The claim will be an array of objects with the following properties:
    - `details`: detailed user info returned from the SSO provider.
    - `issuer`: the issuer of the SSO provider.
    - `identityId`: the user id of the user in the SSO provider.
  - The new claims will share the same scope as the social `identities` claim.
  - When the user `identities` scope is requested, the new `sso_identities` claim will be returned along with the `identities` claim in the userinfo endpoint response.

- 76fd33b7e: support default roles for users

### Patch Changes

- 558986d28: update documentation reference links
- 458746c9a: fix Microsoft EntraID OIDC SSO connector invalid authorization code response bug

  - For public organizations access EntraID OIDC applications, the token endpoint returns `expires_in` value type in number.
  - For private organization access only applications, the token endpoint returns `expires_in` value type in string.
  - Expected `expires_in` value type is number. (See [v2-oauth2-auth-code-flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow#successful-response-2) for reference)

  String type `expires_in` value is not supported by the current Microsoft EntraID OIDC connector, a invalid authorization response error will be thrown.
  Update the token response guard to handle both number and string type `expires_in` value. Make the SSO connector more robust.

- Updated dependencies [25d67f33f]
- Updated dependencies [e04d9523a]
- Updated dependencies [cb1a38c40]
- Updated dependencies [558986d28]
- Updated dependencies [b5104d8c1]
- Updated dependencies [0c70d65c7]
- Updated dependencies [a0b19513b]
- Updated dependencies [07ac3e87c]
- Updated dependencies [c558affac]
- Updated dependencies [76fd33b7e]
  - @logto/schemas@1.17.0
  - @logto/cli@1.17.0
  - @logto/console@1.15.0
  - @logto/phrases@1.11.0
  - @logto/experience@1.6.2
  - @logto/core-kit@2.5.0

## 1.16.0

### Minor Changes

- 8ef021fb3: add support for Redis Cluster and extra TLS options for Redis connections
- 21bb35b12: refactor the definition of hook event types

  - Add `DataHook` event types. `DataHook` are triggered by data changes.
  - Add "interaction" prefix to existing hook event types. Interaction hook events are triggered by end user interactions, e.g. completing sign-in.

- e8c41b164: support organization custom data

  Now you can save additional data associated with the organization with the organization-level `customData` field by:

  - Edit in the Console organization details page.
  - Specify `customData` field when using organization Management APIs.

- 5872172cb: enable custom JWT feature for OSS version

  OSS version users can now use custom JWT feature to add custom claims to JWT access tokens payload (previously, this feature was only available to Logto Cloud).

- 1ef32d6d5: update token grant to support organization API resources

  Organization roles can be assigned with scopes (permissions) from the API resources, and the token grant now supports this.

  Once the user is consent to an application with "resources" assigned, the token grant will now include the scopes inherited from all assigned organization roles.

  Users can narrow down the scopes by passing `organization_id` when granting an access token, and the token will only include the scopes from the organization roles of the specified organization, the access token will contain an extra claim `organization_id` to indicate the organization the token is granted for. Then the resource server can use this claim to protect the resource with additional organization-level authorization.

  This change is backward compatible, and the existing token grant will continue to work as before.

### Patch Changes

- 52df3ebbb: Bug fix: organization invitation APIs should handle invitee emails case insensitively
- 368385b93: Management API will not return 500 in production for status codes that are not listed in the OpenAPI spec
- d54530356: Fix OIDC AccessDenied error code to 403.

  This error may happen when you try to grant an access token to a user lacking the required permissions, especially when granting for orgnization related resources. The error code should be 403 instead of 400.

- 5b03030de: Not allow to modify management API resource through API.

  Previously, management API resource and its scopes are readonly in Console. But it was possible to modify through the API. This is not allowed anymore.

- 5660c54cb: Sign out user after deletion or suspension

  When a user is deleted or suspended through Management API, they should be signed out immediately, including sessions and refresh tokens.

- a9ccfc738: implement request ID for API requests

  - All requests will now include a request ID in the headers (`Logto-Core-Request-Id`)
  - Terminal logs will now include the request ID as the prefix

- bbd399e15: fix the new user from SSO register hook event not triggering bug

  ### Issue

  When a new user registers via SSO, the `PostRegister` interaction hook event is not triggered. `PostSignIn` event is mistakenly triggered instead.

  ### Root Cause

  In the SSO `post /api/interaction/sso/:connectionId/registration` API, we update the interaction event to `Register`.
  However, the hook middleware reads the event from interaction session ahead of the API logic, and the event is not updated resulting in the wrong event being triggered.

  In the current interaction API design, we should mutate the interaction event by calling the `PUT /api/interaction/event` API, instead of updating the event directly in the submit interaction APIs. (Just like the no direct mutation rule for a react state). So we can ensure the correct side effect like logs and hooks are triggered properly.

  All the other sign-in methods are using the `PUT /api/interaction/event` API to update the event. But when implementing the SSO registration API, we were trying to reduce the API requests and directly updated the event in the registration API which will submit the interaction directly.

  ### Solution

  Remove the event update logic in the SSO registration API and call the `PUT /api/interaction/event` API to update the event.
  This will ensure the correct event is triggered in the hook middleware.

  ### Action Items

  Align the current interaction API design for now.
  Need to improve the session/interaction API logic to simplify the whole process.

- b4b8015db: fix a bug that prevents invitee from accepting the organization invitation if the email letter case is not matching
- b575f57ac: Support comma separated resource parameter

  Some third-party libraries or plugins do not support array of resources, and can only specify `resource` through `additionalParameters` config, e.g. `flutter-appauth`. However, only one resource can be specified at a time in this way. This PR enables comma separated resource parameter support in Logto core service, so that multiple resources can be specified via a single string.

  For example: Auth URL like `/oidc/auth?resource=https://example.com/api1,https://example.com/api2` will be interpreted and parsed to Logto core service as `/ordc/auth?resource=https://example.com/api1&resource=https://example.com/api2`.

- aacbebcbc: Provide management API to fetch user organization scopes based on user organization roles

  - GET `organizations/:id/users/:userId/scopes`

- 3486b12e8: Fix file upload API.

  The `koa-body` has been upgraded to the latest version, which caused the file upload API to break. This change fixes the issue.

  The `ctx.request.files.file` in the new version is an array, so the code has been updated to pick the first one.

- ead2abde6: fix a bug that API resource indicator does not work if the indicator is not followed by a trailing slash or a pathname

  - Bump `oidc-provider@8.4.6` to fix the above issue

- Updated dependencies [21bb35b12]
- Updated dependencies [5b03030de]
- Updated dependencies [b80934ac5]
- Updated dependencies [a9ccfc738]
- Updated dependencies [e8c41b164]
- Updated dependencies [5872172cb]
- Updated dependencies [6fe6f87bc]
- Updated dependencies [21bb35b12]
- Updated dependencies [bbd399e15]
- Updated dependencies [3486b12e8]
- Updated dependencies [9cf03c8ed]
- Updated dependencies [c1c746bca]
  - @logto/schemas@1.16.0
  - @logto/console@1.14.0
  - @logto/phrases@1.10.1
  - @logto/experience@1.6.1
  - @logto/app-insights@2.0.0
  - @logto/shared@3.1.1
  - @logto/cli@1.16.0

## 1.15.0

### Minor Changes

- 172411946: Add avatar and customData fields to create user API (POST /api/users)
- abffb9f95: full oidc standard claims support

  We have added support for the remaining [OpenID Connect standard claims](https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims). Now, these claims are accessible in both ID tokens and the response from the `/me` endpoint.

  Additionally, we adhere to the standard scopes - claims mapping. This means that you can retrieve most of the profile claims using the `profile` scope, and the `address` claim can be obtained by using the `address` scope.

  For all newly introduced claims, we store them in the `user.profile` field.

  > ![Note]
  > Unlike other database fields (e.g. `name`), the claims stored in the `profile` field will fall back to `undefined` rather than `null`. We refrain from using `?? null` here to reduce the size of ID tokens, since `undefined` fields will be stripped in tokens.

- 2cbc591ff: support `first_screen` parameter in authentication request

  Sign-in experience can be initiated with a specific screen by setting the `first_screen` parameter in the OIDC authentication request. This parameter is intended to replace the `interaction_mode` parameter, which is now deprecated.

  The `first_screen` parameter can have the following values:

  - `signIn`: The sign-in screen is displayed first.
  - `register`: The registration screen is displayed first.

  Here's a non-normative example of how to use the `first_screen` parameter:

  ```
  GET /authorize?
    response_type=code
    &client_id=your_client_id
    &redirect_uri=https%3A%2F%2Fclient.example.org%2Fcb
    &scope=openid
    &state=af0ifjsldkj
    &nonce=n-0S6_WzA2Mj
    &first_screen=signIn
  ```

  When `first_screen` is set, the legacy `interaction_mode` parameter is ignored.

- 468558721: Get organization roles with search keyword.
- cc01acbd0: Create a new user through API with password digest and corresponding algorithm
- 2cbc591ff: support direct sign-in

  Instead of showing a screen for the user to choose between the sign-in methods, a specific sign-in method can be initiated directly by setting the `direct_sign_in` parameter in the OIDC authentication request.

  This parameter follows the format of `direct_sign_in=<method>:<target>`, where:

  - `<method>` is the sign-in method to trigger. Currently the only supported value is `social`.
  - `<target>` is the target value for the sign-in method. If the method is `social`, the value is the social connector's `target`.

  When a valid `direct_sign_in` parameter is set, the first screen will be skipped and the specified sign-in method will be triggered immediately upon entering the sign-in experience. If the parameter is invalid, the default behavior of showing the first screen will be used.

### Patch Changes

- 7c22c50cb: Fix SSO connector new user authentication internal server error.

  ## Description

  Thanks to the [issue](https://github.com/logto-io/logto/issues/5502) report, we found that the SSO connector new user authentication was causing an internal server error. Should return an 422 status code instead of 500. Frontend sign-in page can not handle the 500 error and complete the new user registration process.

  ### Root cause

  When the SSO connector returns a new user that does not exist in the Logto database, the backend with throw a 422 error. Frontend relies the 422 error to redirect and complete the new user registration process.

  However, the backend was throwing a 500 error instead. That is because we applied a strict API response status code guard at the koaGuard middleware level. The status code 422 was not listed. Therefore, the middleware threw a 500 error.

  ### Solution

  We added the 422 status code to the koaGuard middleware. Now, the backend will return a 422 status code when the SSO connector returns a new user that does not exist in the Logto database. The frontend sign-in page can handle the 422 error and complete the new user registration process.

- Updated dependencies [5758f84f5]
- Updated dependencies [57d97a4df]
- Updated dependencies [7756f50f8]
- Updated dependencies [abffb9f95]
- Updated dependencies [746483c49]
- Updated dependencies [2cbc591ff]
- Updated dependencies [57d97a4df]
- Updated dependencies [cc01acbd0]
- Updated dependencies [2cbc591ff]
- Updated dependencies [951865859]
- Updated dependencies [5a7204571]
- Updated dependencies [2cbc591ff]
- Updated dependencies [57d97a4df]
- Updated dependencies [2c10c2423]
  - @logto/console@1.13.0
  - @logto/phrases@1.10.0
  - @logto/connector-kit@3.0.0
  - @logto/experience@1.6.0
  - @logto/core-kit@2.4.0
  - @logto/schemas@1.15.0
  - @logto/phrases-experience@1.6.1
  - @logto/demo-app@1.2.0
  - @logto/cli@1.15.0
  - @logto/shared@3.1.0

## 1.14.0

### Minor Changes

- 532454b92: support form post callback for social connectors

  Add the `POST /callback/:connectorId` endpoint to handle the form post callback for social connectors. This usefull for the connectors that require a form post callback to complete the authentication process, such as Apple.

### Patch Changes

- @logto/schemas@1.14.0
- @logto/cli@1.14.0

## 1.13.1

### Patch Changes

- Updated dependencies [677054a24]
  - @logto/console@1.12.1
  - @logto/schemas@1.13.1
  - @logto/cli@1.13.1

## 1.13.0

### Minor Changes

- 32df9acde: implement Logto core API to support the new third-party application feature, and user consent interaction flow

  ### Management API

  - Add new endpoint `/applications/sign-in-experiences` with `PUT`, `GET` methods to manage the application level sign-in experiences.
  - Add new endpoint `/applications/:id/users/:userId/consent-organizations` with `PUT`, `GET`, `POST`, `DELETE` methods to manage the user granted organizations for the third-party application.
  - Add new endpoint `/applications/:id/user-consent-scopes` with `GET`, `POST`, `DELETE` methods to manage the user consent resource, organization, and user scopes for the third-party application.
  - Update the `/applications` endpoint to include the new `is_third_party` field. Support create third-party applications, and query by `is_third_party` field.

  ### Interaction API

  - Add the `koaAutoConsent` to support the auto-consent interaction flow for the first-party application. If is the first-party application we can auto-consent the requested scopes. If is the third-party application we need to redirect the user to the consent page to get the user consent manually.
  - Add the `GET /interaction/consent` endpoint to support fetching the consent context for the user consent page. Including the application detail, authenticated user info, all the requested scopes and user organizations info (if requested scopes include the organization scope).
  - Update the `POST /interaction/consent` endpoint to support the user consent interaction flow. Including grant all the missing scopes, and update the user granted organizations for the third-party application.

- 31e60811d: use Node 20 LTS for engine requirement.

  Note: We mark it as minor because Logto is shipping with Docker image and it's not a breaking change for users.

### Patch Changes

- 9222eb9f8: Set `on conflict do nothing` for all the `RelationQueries` insert operation.

  - For all the relation table entities, we want to safely insert them into the database. If the relation entity already exists, instead of throwing an error, we ignore the insert operation, especially on a batch insert. Unlike other resource data entities, user does not care if the relation entity already exists. Therefore, we want to silently ignore the insert operation if the relation entity already exists.

- acb7fd3fe: Add case sensitive username env variable
- 9089dbf84: upgrade TypeScript to 5.3.3
- Updated dependencies [a2ce0be46]
- Updated dependencies [e4c73e7bb]
- Updated dependencies [acb7fd3fe]
- Updated dependencies [32df9acde]
- Updated dependencies [9089dbf84]
- Updated dependencies [c14cd1827]
- Updated dependencies [b40bae9c5]
- Updated dependencies [32df9acde]
- Updated dependencies [04ec78a91]
- Updated dependencies [32df9acde]
- Updated dependencies [715dba2ce]
- Updated dependencies [31e60811d]
- Updated dependencies [8c4bfbce1]
- Updated dependencies [32df9acde]
- Updated dependencies [570a4ea9e]
- Updated dependencies [570a4ea9e]
- Updated dependencies [6befe6014]
  - @logto/schemas@1.13.0
  - @logto/cli@1.13.0
  - @logto/shared@3.1.0
  - @logto/experience@1.5.0
  - @logto/connector-kit@2.1.0
  - @logto/language-kit@1.1.0
  - @logto/phrases-experience@1.6.0
  - @logto/core-kit@2.3.0
  - @logto/app-insights@1.4.0
  - @logto/demo-app@1.1.0
  - @logto/console@1.12.0
  - @logto/phrases@1.9.0

## 1.12.0

### Minor Changes

- 9a7b19e49: Support single sign-on (SSO) on Logto.

  - Implement new SSO connector management APIs.

    - `GET /api/sso-connector-providers` - List all the supported SSO connector providers.
    - `POST /api/sso-connectors` - Create new SSO connector.
    - `GET /api/sso-connectors` - List all the SSO connectors.
    - `GET /api/sso-connectors/:id` - Get SSO connector by id.
    - `PATCH /api/sso-connectors/:id` - Update SSO connector by id.
    - `DELETE /api/sso-connectors/:id` - Delete SSO connector by id.

  - Implement new SSO interaction APIs to enable the SSO connector sign-in methods

    - `POST /api/interaction/single-sign-on/:connectorId/authorization-url` - Init a new SSO connector sign-in interaction flow by retrieving the IdP's authorization URL.
    - `POST /api/interaction/single-sign-on/:connectorId/authentication` - Handle the SSO connector sign-in interaction flow by retrieving the IdP's authentication data.
    - `POST /api/interaction/single-sign-on/:connectorId/registration` - Create new user account by using the SSO IdP's authentication result.
    - `GET /api/interaction/single-sign-on/connectors` - List all the enabled SSO connectors by a given email address.

  - Implement new SSO connector factory to support different SSO connector providers.
    - `OIDC` - Standard OIDC connector that can be used to connect with any OIDC compatible IdP.
    - `SAML` - Standard SAML 2.0 connector that can be used to connect with any SAML 2.0 compatible IdP.
    - `AzureAD` - Azure Active Directory connector that can be used to connect with Azure AD.
    - `Okta` - Okta connector that can be used to connect with Okta.
    - `Google Workspace` - Google Workspace connector that can be used to connect with Google Workspace.

- becf59169: introduce Logto Organizations

  The term "organization" is also used in other forms, such as "workspace", "team", "company", etc. In Logto, we use "organization" as the generic term to represent the concept of multi-tenancy.

  From now, you can create multiple organizations in Logto, each of which can have its own users, while in the same identity pool.

  Plus, we also introduce the concept of "organization template". It is a set of permissions and roles that applies to all organizations, while a user can have different roles in different organizations.

  See [🏢 Organizations (Multi-tenancy)](https://docs.logto.io/docs/recipes/organizations/) for more details.

### Patch Changes

- b05fb2960: add summary and description to APIs
- 9a4da065d: fix incorrect swagger components
- b4f702a86: userinfo endpoint will return `organization_data` claim if organization scope is requested

  The claim includes all organizations that the user is a member of with the following structure:

  ```json
  {
    "organization_data": [
      {
        "id": "organization_id",
        "name": "organization_name",
        "description": "organization_description"
      }
    ]
  }
  ```

- 3e92a2032: refactor: add user ip to webhook event payload
- Updated dependencies [9a7b19e49]
- Updated dependencies [9a7b19e49]
- Updated dependencies [4b90782ae]
- Updated dependencies [9a7b19e49]
- Updated dependencies [9421375d7]
- Updated dependencies [becf59169]
- Updated dependencies [b4f702a86]
- Updated dependencies [3e92a2032]
- Updated dependencies [9a7b19e49]
- Updated dependencies [9a7b19e49]
  - @logto/experience@1.4.0
  - @logto/phrases@1.8.0
  - @logto/cli@1.12.0
  - @logto/console@1.11.0
  - @logto/core-kit@2.2.1
  - @logto/schemas@1.12.0
  - @logto/phrases-experience@1.5.0

## 1.11.0

### Minor Changes

- 6727f629d: feature: introduce multi-factor authentication

  We're excited to announce that Logto now supports multi-factor authentication (MFA) for your sign-in experience. Navigate to the "Multi-factor auth" tab to configure how you want to secure your users' accounts.

  In this release, we introduce the following MFA methods:

  - Authenticator app OTP: users can add any authenticator app that supports the TOTP standard, such as Google Authenticator, Duo, etc.
  - WebAuthn (Passkey): users can use the standard WebAuthn protocol to register a hardware security key, such as biometric keys, Yubikey, etc.
  - Backup codes：users can generate a set of backup codes to use when they don't have access to other MFA methods.

  For a smooth transition, we also support to configure the MFA policy to require MFA for sign-in experience, or to allow users to opt-in to MFA.

### Patch Changes

- bbe7f0b8e: refactored swagger json api

  - reuse parameter definitions, which reduces the size of the swagger response.
  - tags are now in sentence case.
  - path parameters now follow the swagger convention, using `{foo}` instead of `:foo`.

- Updated dependencies [6727f629d]
  - @logto/console@1.10.0
  - @logto/experience@1.3.0
  - @logto/phrases@1.7.0
  - @logto/phrases-experience@1.4.0
  - @logto/schemas@1.11.0
  - @logto/cli@1.11.0

## 1.10.1

### Patch Changes

- 46d0d4c0b: convert private signing key type from string to JSON object, in order to provide additional information such as key ID and creation timestamp.
- 1ab39d19b: fix 500 error when using search component in console to filter both roles and applications.
- Updated dependencies [46d0d4c0b]
- Updated dependencies [1ab39d19b]
- Updated dependencies [87df417d1]
- Updated dependencies [d24aaedf5]
  - @logto/schemas@1.10.1
  - @logto/cli@1.10.1
  - @logto/console@1.9.0
  - @logto/phrases@1.6.0
  - @logto/connector-kit@2.0.0
  - @logto/experience@1.2.1
  - @logto/shared@3.0.0

## 1.10.0

### Minor Changes

- 03bc7888b: machine-to-machine (M2M) role-based access control (RBAC)

  ### Summary

  This feature enables Logto users to apply role-based access control (RBAC) to their machine-to-machine (M2M) applications.

  With the update, Logto users can now effectively manage permissions for their M2M applications, resulting in improved security and flexibility.

  Following new APIs are added for M2M role management:

  **Applications**

  - `POST /applications/:appId/roles` assigns role(s) to the M2M application
  - `DELETE /applications/:appId/roles/:roleId` deletes the role from the M2M application
  - `GET /applications/:appId/roles` lists all roles assigned to the M2M application

  **Roles**

  - `POST /roles/:roleId/applications` assigns the role to multiple M2M applications
  - `DELETE /roles/:roleId/applications/:appId` removes the M2M application assigned to the role
  - `GET /roles/:roleId/applications` lists all M2M applications granted with the role

  Updated following API:

  **Roles**

  - `POST /roles` to specify the role type (either `user` or `machine-to-machine` role)

  **Users**

  - `POST /users/:userId/roles` to prevent assigning M2M roles to end-users

- 2c340d379: support `roles` scope for ID token to issue `roles` claim

### Patch Changes

- Updated dependencies [2c340d379]
  - @logto/core-kit@2.2.0
  - @logto/schemas@1.10.0
  - @logto/cli@1.10.0

## 1.9.2

### Patch Changes

- 18181f892: standardize id and secret generators

  - Remove `buildIdGenerator` export from `@logto/shared`
  - Add `generateStandardSecret` and `generateStandardShortId` exports to `@logto/shared`
  - Align comment and implementation of `buildIdGenerator` in `@logto/shared`
    - The comment stated the function will include uppercase letters by default, but it did not; Now it does.
  - Use `generateStandardSecret` for all secret generation

- 827123faa: block an identifier from verification for 10 minutes after 5 failed attempts within 1 hour
- Updated dependencies [a8b5a020f]
- Updated dependencies [18181f892]
  - @logto/console@1.8.0
  - @logto/shared@3.0.0
  - @logto/schemas@1.9.2
  - @logto/cli@1.9.2
  - @logto/core-kit@2.1.2

## 1.9.1

### Patch Changes

- Updated dependencies [a4b44dde5]
- Updated dependencies [6f5a0acad]
  - @logto/console@1.7.1
  - @logto/phrases-experience@1.3.1
  - @logto/core-kit@2.1.1
  - @logto/experience@1.2.1
  - @logto/schemas@1.9.1
  - @logto/cli@1.9.1

## 1.9.0

### Minor Changes

- e8b0b1d02: feature: password policy

  ### Summary

  This feature enables custom password policy for users. Now it is possible to guard with the following rules when a user is creating a new password:

  - Minimum length (default: `8`)
  - Minimum character types (default: `1`)
  - If the password has been pwned (default: `true`)
  - If the password is exactly the same as or made up of the restricted phrases:
    - Repetitive or sequential characters (default: `true`)
    - User information (default: `true`)
    - Custom words (default: `[]`)

  If you are an existing Logto Cloud user or upgrading from a previous version, to ensure a smooth experience, we'll keep the original policy as much as possible:

  > The original password policy requires a minimum length of 8 and at least 2 character types (letters, numbers, and symbols).

  Note in the new policy implementation, it is not possible to combine lower and upper case letters into one character type. So the original password policy will be translated into the following:

  - Minimum length: `8`
  - Minimum character types: `2`
  - Pwned: `false`
  - Repetitive or sequential characters: `false`
  - User information: `false`
  - Custom words: `[]`

  If you want to change the policy, you can do it:

  - Logto Console -> Sign-in experience -> Password policy.
  - Update `passwordPolicy` property in the sign-in experience via Management API.

  ### Side effects

  - All new users will be affected by the new policy immediately.
  - Existing users will not be affected by the new policy until they change their password.
  - We removed password restrictions when adding or updating a user via Management API.

- 17fd64e64: Support region option for s3 storage

### Patch Changes

- f8408fa77: rename the package `phrases-ui` to `phrases-experience`
- f6723d5e2: rename the package `ui` to `experience`
- Updated dependencies [e8b0b1d02]
- Updated dependencies [daf9674b6]
- Updated dependencies [f8408fa77]
- Updated dependencies [17fd64e64]
- Updated dependencies [18e05586c]
- Updated dependencies [f6723d5e2]
- Updated dependencies [310698b0d]
- Updated dependencies [5d78c7271]
  - @logto/schemas@1.9.0
  - @logto/console@1.7.0
  - @logto/phrases@1.5.0
  - @logto/phrases-experience@1.3.0
  - @logto/core-kit@2.1.0
  - @logto/experience@1.2.0
  - @logto/cli@1.9.0
  - @logto/shared@2.0.1

## 1.8.0

### Patch Changes

- 0b519e548: allow non-http origins for application CORS
- Updated dependencies [0b519e548]
- Updated dependencies [d90b4e7f6]
- Updated dependencies [ae0ef919f]
  - @logto/console@1.6.0
  - @logto/schemas@1.8.0
  - @logto/cli@1.8.0

## 1.7.0

### Minor Changes

- 5ccdd7f31: Record daily active users

### Patch Changes

- Updated dependencies [16d83dd2f]
- Updated dependencies [5ccdd7f31]
- Updated dependencies [fde330a8b]
  - @logto/console@1.5.1
  - @logto/schemas@1.7.0
  - @logto/cli@1.7.0

## 1.6.0

### Minor Changes

- ecbecd8e4: various application improvements

  - Show OpenID Provider configuration endpoint in Console
  - Configure "Rotate Refresh Token" in Console
  - Configure "Refresh Token TTL" in Console

### Patch Changes

- Updated dependencies [ecbecd8e4]
- Updated dependencies [e9c2c9a6d]
- Updated dependencies [c743cef42]
- Updated dependencies [ecbecd8e4]
- Updated dependencies [cfe4fce51]
  - @logto/cli@1.6.0
  - @logto/core-kit@2.0.1
  - @logto/ui@1.1.5
  - @logto/console@1.5.0
  - @logto/schemas@1.6.0
  - @logto/phrases@1.4.1
  - @logto/app-insights@1.3.1

## 1.5.0

### Minor Changes

- 73666f8fa: Provide new features for webhooks

  ## Features

  - Manage webhooks via the Admin Console
  - Securing webhooks by validating signature
  - Allow to enable/disable a webhook
  - Track recent execution status of a webhook
  - Support multi-events for a webhook

  ## Updates

  - schemas: add `name`, `events`, `signingKey`, and `enabled` fields to the `hook` schema
  - core: change the `user-agent` value from `Logto (https://logto.io)` to `Logto (https://logto.io/)` in the webhook request headers
  - core: deprecate `event` field in all hook-related APIs, use `events` instead
  - core: deprecate `retries` field in the `HookConfig` for all hook-related APIs, now it will fallback to `3` if not specified and will be removed in the future
  - core: add new APIs for webhook management
    - `GET /api/hooks/:id/recent-logs` to retrieve recent execution logs(24h) of a webhook
    - `POST /api/hooks/:id/test` to test a webhook
    - `PATCH /api/hooks/:id/signing-key` to regenerate the signing key of a webhook
  - core: support query webhook execution stats(24h) via `GET /api/hooks/:id` and `GET /api/hooks/:id` by specifying `includeExecutionStats` query parameter
  - console: support webhook management

- 268dc50e7: Support setting default API Resource from Console and API

  - New API Resources will not be treated as default.
  - Added `PATCH /resources/:id/is-default` to setting `isDefault` for an API Resource.
    - Only one default API Resource is allowed per tenant. Setting one API default will reset all others.

- fa0dbafe8: Add custom domain support

### Patch Changes

- ac65c8de4: ### Enable strict CSP policy check header

  This change removes the report only flag from CSP security header settings, which will enables the strict CSP policy check for all requests.

- 3d9885233: ## Bump oidc-provider version

  Bump oidc-provider version to [v8.2.2](https://github.com/panva/node-oidc-provider/releases/tag/v8.2.2). This version fixes a bug that prevented the revoked scopes from being removed from the access token.

  > Issued Access Tokens always only contain scopes that are defined on the respective Resource Server (returned from features.resourceIndicators.getResourceServerInfo).

  If the scopes are revoked from the resource server, they should be removed from the newly granted access token. This is now fixed in the new version of oidc-provider.

- 813e21639: Bug fix: reset password webhook should be triggered when the user resets password
- Updated dependencies [2cab3787c]
- Updated dependencies [73666f8fa]
- Updated dependencies [268dc50e7]
- Updated dependencies [fa0dbafe8]
- Updated dependencies [497d5b526]
  - @logto/schemas@1.5.0
  - @logto/console@1.4.0
  - @logto/phrases@1.4.0
  - @logto/cli@1.5.0

## 1.4.0

### Minor Changes

- 9a3aa3aae: Automatically sync the trusted social email and phone info to the new registered user profile
- 5d6720805: add config `alwaysIssueRefreshToken` for web apps to unblock OAuth integrations that are not strictly conform OpenID Connect.

  when it's enabled, Refresh Tokens will be always issued regardless if `prompt=consent` was present in the authorization request.

### Patch Changes

- 5d6720805: parse requests with `application/json` content-type for `/oidc` APIs to increase compatibility
- Updated dependencies [5d6720805]
- Updated dependencies [5d6720805]
  - @logto/cli@1.4.0
  - @logto/console@1.3.0
  - @logto/phrases@1.3.0
  - @logto/schemas@1.4.0

## 1.3.1

### Patch Changes

- 5a59cd38e: Disable pkce requirement for traditional web app
  - @logto/schemas@1.3.1
  - @logto/cli@1.3.1

## 1.3.0

### Minor Changes

- 0023dfe38: Provide management APIs to help link social identities to user

  - POST `/users/:userId/identities` to link a social identity to a user
  - POST `/connectors/:connectorId/authorization-uri` to get the authorization URI for a connector

### Patch Changes

- 1642df7e1: add response schemas to swagger.json API
- Updated dependencies [a65bc9b13]
- Updated dependencies [beb6ebad5]
  - @logto/console@1.2.4
  - @logto/schemas@1.3.0
  - @logto/cli@1.3.0

## 1.2.3

### Patch Changes

- 046a5771b: upgrade i18next series packages (#3733, #3743)
- Updated dependencies [046a5771b]
  - @logto/console@1.2.3
  - @logto/demo-app@1.0.1
  - @logto/ui@1.1.4
  - @logto/schemas@1.2.3
  - @logto/cli@1.2.3

## 1.2.2

### Patch Changes

- Updated dependencies [4331deb6f]
- Updated dependencies [748878ce5]
  - @logto/app-insights@1.2.0
  - @logto/console@1.2.2
  - @logto/ui@1.1.3
  - @logto/schemas@1.2.2
  - @logto/cli@1.2.2

## 1.2.1

### Patch Changes

- Updated dependencies [352807b16]
  - @logto/app-insights@1.1.0
  - @logto/console@1.2.1
  - @logto/ui@1.1.2
  - @logto/schemas@1.2.1
  - @logto/cli@1.2.1

## 1.2.0

### Minor Changes

- 1548e0732: implement a central cache store to cache well-known with Redis implementation

### Patch Changes

- 7af8e9c9b: Add new management API `/users/:userId/password/verify` to help verify user password, which would be helpful when building custom profile or sign-in pages
- 6b1948592: Provide management API to detect if a user has set the password.
- 4945b0be2: Apply security headers

  Apply security headers to logto http request response using (helmetjs)[https://helmetjs.github.io/].

  - [x] crossOriginOpenerPolicy
  - [x] crossOriginEmbedderPolicy
  - [x] crossOriginResourcePolicy
  - [x] hidePoweredBy
  - [x] hsts
  - [x] ieNoOpen
  - [x] noSniff
  - [x] referrerPolicy
  - [x] xssFilter
  - [x] Content-Security-Policy

- Updated dependencies [6cbc90389]
- Updated dependencies [3c84d81ff]
- Updated dependencies [ae6a54993]
- Updated dependencies [206fba2b5]
- Updated dependencies [457cb2822]
- Updated dependencies [736d6d212]
- Updated dependencies [4945b0be2]
- Updated dependencies [c5eb3a2ba]
- Updated dependencies [5553425fc]
- Updated dependencies [30033421c]
- Updated dependencies [91906f0eb]
  - @logto/console@1.2.0
  - @logto/cli@1.2.0
  - @logto/phrases@1.2.0
  - @logto/phrases-ui@1.2.0
  - @logto/schemas@1.2.0
  - @logto/shared@2.0.0
  - @logto/ui@1.1.1
  - @logto/core-kit@2.0.0
  - @logto/connector-kit@1.1.1
  - @logto/demo-app@1.0.0

## 1.1.0

### Patch Changes

- Updated dependencies [f9ca7cc49]
- Updated dependencies [37714d153]
- Updated dependencies [f3d60a516]
- Updated dependencies [5c50957a9]
- Updated dependencies [e9e8a6e11]
- Updated dependencies [e2ec1f93e]
  - @logto/phrases@1.1.0
  - @logto/phrases-ui@1.1.0
  - @logto/cli@1.1.0
  - @logto/schemas@1.1.0
  - @logto/shared@1.0.3

## 1.0.3

### Patch Changes

- Updated dependencies [5b4da1e3d]
  - @logto/schemas@1.0.7
  - @logto/cli@1.0.3
  - @logto/shared@1.0.2

## 1.0.2

### Patch Changes

- Updated dependencies [621b09ba1]
  - @logto/schemas@1.0.1
  - @logto/cli@1.0.2
  - @logto/shared@1.0.1

## 1.0.1

### Patch Changes

- 03ac35e75: fix applications_roles query
  - @logto/cli@1.0.1

## 1.0.0

### Major Changes

- c12717412: **Decouple users and admins**

  ## 💥 BREAKING CHANGES 💥

  Logto was using a single port to serve both normal users and admins, as well as the web console. While we continuously maintain a high level of security, it’ll still be great to decouple these components into two separate parts to keep data isolated and provide a flexible infrastructure.

  From this version, Logto now listens to two ports by default, one for normal users (`3001`), and one for admins (`3002`).

  - Nothing changed for normal users. No adaption is needed.
  - For admin users:
    - The default Admin Console URL has been changed to `http://localhost:3002/console`.
    - To change the admin port, set the environment variable `ADMIN_PORT`. For instance, `ADMIN_PORT=3456`.
    - You can specify a custom endpoint for admins by setting the environment variable `ADMIN_ENDPOINT`. For example, `ADMIN_ENDPOINT=https://admin.your-domain.com`.
    - You can now completely disable admin endpoints by setting `ADMIN_DISABLE_LOCALHOST=1` and leaving `ADMIN_ENDPOINT` unset.
    - Admin Console and admin user data are not accessible via normal user endpoints, including `localhost` and `ENDPOINT` from the environment.
    - Admin Console no longer displays audit logs of admin users. However, these logs still exist in the database, and Logto still inserts admin user logs. There is just no convenient interface to inspect them.
    - Due to the data isolation, the numbers on the dashboard may slightly decrease (admins are excluded).

  If you are upgrading from a previous version, simply run the database alteration command as usual, and we'll take care of the rest.

  > **Note** DID YOU KNOW
  >
  > Under the hood, we use the powerful Postgres feature Row-Level Security to isolate admin and user data.

- 1c9160112: Packages are now ESM.
- 343b1090f: **💥 BREAKING CHANGE 💥** Move `/api/phrase` API to `/api/.well-known/phrases`
- f41fd3f05: drop settings table and add systems table

  **BREAKING CHANGES**

  - core: removed `GET /settings` and `PATCH /settings` API
  - core: added `GET /configs/admin-console` and `PATCH /configs/admin-console` API
    - `/configs/*` APIs are config/key-specific now. they may have different logic per key
  - cli: change valid `logto db config` keys by removing `alterationState` and adding `adminConsole` since:
    - OIDC configs and admin console configs are tenant-level configs (the concept of "tenant" can be ignored until we officially announce it)
    - alteration state is still a system-wide config

### Minor Changes

- c12717412: - mask sensitive password value in audit logs
- f41fd3f05: Replace `passcode` naming convention in the interaction APIs and main flow ui with `verificationCode`.
- c12717412: ## Creating your social connector with ease

  We’re excited to announce that Logto now supports standard protocols (SAML, OIDC, and OAuth2.0) for creating social connectors to integrate external identity providers. Each protocol can create multiple social connectors, giving you more control over your access needs.

  To simplify the process of configuring social connectors, we’re replacing code-edit with simple forms. SAML already supports form configuration, with other connectors coming soon. This means you don’t need to compare documents or worry about code format.

- c12717412: ## Enable connector method `getUserInfo` read and write access to DB

  Logto connectors are designed to be stateless to the extent possible and practical, but it still has some exceptions at times.

  With the recent addition of database read and write access, connectors can now store persistent information. For example, connectors can now store access tokens and refresh tokens to minimize number of requests to social vendor's APIs.

- 343b1090f: - Automatically create a new tenant for new cloud users
  - Support path-based multi-tenancy
- 343b1090f: Add storage provider: S3Storage
- 343b1090f: Allow admin tenant admin to create tenants without limitation
- 343b1090f: ### Add privacy policy url

  In addition to the terms of service url, we also provide a privacy policy url field in the sign-in-experience settings. To better support the end-users' privacy declaration needs.

- 18e3b82e6: Add user suspend API endpoint

  Use `PATCH /api/users/:userId/is-suspended` to update a user's suspended state, once a user is suspended, all refresh tokens belong to this user will be revoked.

  Suspended users will get an error toast when trying to sign in.

- 343b1090f: Add API for uploading user images to storage providers: Azure Storage.
- f41fd3f05: Officially cleanup all deprecated `/session` APIs in core and all the related integration tests.
- 343b1090f: **Add `sessionNotFoundRedirectUrl` tenant config**

  - User can use this optional config to designate the URL to redirect if session not found in Sign-in Experience.
  - Session guard now works for root path as well.

- 343b1090f: New feature: User account settings page

  - We have removed the previous settings page and moved it to the account settings page. You can access to the new settings menu by clicking the user avatar in the top right corner.
  - You can directly change the language or theme from the popover menu, and explore more account settings by clicking the "Profile" menu item.
  - You can update your avatar, name and username in the profile page, and also changing your password.
  - [Cloud] Cloud users can also link their email address and social accounts (Google and GitHub at first launch).

- 343b1090f: remove the branding style config and make the logo URL config optional
- c12717412: **Customize CSS for Sign-in Experience**

  We have put a lot of effort into improving the user sign-in experience and have provided a brand color option for the UI. However, we know that fine-tuning UI requirements can be unpredictable. While Logto is still exploring the best options for customization, we want to provide a programmatic method to unblock your development.

  You can now use the Management API `PATCH /api/sign-in-exp` with body `{ "customCss": "arbitrary string" }` to set customized CSS for the sign-in experience. You should see the value of `customCss` attached after `<title>` of the page. If the style has a higher priority, it should be able to override.

  > **Note**
  >
  > Since Logto uses CSS Modules, you may see a hash value in the `class` property of DOM elements (e.g. a `<div>` with `vUugRG_container`). To override these, you can use the `$=` CSS selector to match elements that end with a specified value. In this case, it should be `div[class$=container]`.

- 2168936b9: **Sign-in Experience v2**

  We are thrilled to announce the release of the newest version of the Sign-in Experience, which includes more ways to sign-in and sign-up, as well as a framework that is easier to understand and more flexible to configure in the Admin Console.

  When compared to Sign-in Experience v1, this version’s capability was expanded so that it could support a greater variety of flexible use cases. For example, now users can sign up with email verification code and sign in with email and password.

  We hope that this will be able to assist developers in delivering a successful sign-in flow, which will also be appreciated by the end users.

- 1c9160112: ### Features

  - Enhanced user search params #2639
  - Web hooks

  ### Improvements

  - Refactored Interaction APIs and Audit logs

- f41fd3f05: - cli: use `ec` with `secp384r1` as the default key generation type
  - core: use `ES384` as the signing algorithm for EC keys
- 343b1090f: ### Add custom content sign-in-experience settings to allow insert custom static html content to the logto sign-in pages

  - feat: combine with the custom css, give the user the ability to further customize the sign-in pages

- fdb2bb48e: **Streamlining the social sign-up flow**

  - detect trusted email (or phone number) from the social account
    - email (or phone number) has been registered: automatically connecting the social identity to the existing user account with a single click
    - email (or phone number) not registered: automatically sync up the user profile with the social provided email (or phone) if and only if marked as a required user profile.

- f41fd3f05: Replace the `sms` naming convention using `phone` cross logto codebase. Including Sign-in Experience types, API paths, API payload and internal variable names.
- 402866994: **💥 Breaking change 💥**

  Use case-insensitive strategy for searching emails

- f41fd3f05: Add support to send and verify verification code in management APIs

### Patch Changes

- e63f5f8b0: Bump connector kit version to fix "Continue" issues on sending email/sms.
- 51f527b0c: bug fixes

  - core: fix 500 error when enabling app admin access in console
  - ui: handle required profile errors on social binding flow

- 343b1090f: ## Refactor the Admin Console 403 flow

  - Add 403 error handler for all AC API requests
  - Show confirm modal to notify the user who is not authorized
  - Click `confirm` button to sign out and redirect user to the sign-in page

- 343b1090f: Add interactionMode extra OIDC params to specify the desired use interaction experience

  - signUp: Deliver a sign-up first interaction experience
  - signIn & undefined: Deliver a default sign-in first interaction experience

- 38970fb88: Fix a Sign-in experience bug that may block some users to sign in.
- 343b1090f: **Seed data for cloud**

  - cli!: remove `oidc` option for `database seed` command as it's unused
  - cli: add hidden `--cloud` option for `database seed` command to init cloud data
  - cli, cloud: appending Redirect URIs to Admin Console will deduplicate values before update
  - move `UrlSet` and `GlobalValues` to `@logto/shared`

- 5e1466f40: Allow localhost CORS when only one endpoint available
- Updated dependencies [343b1090f]
- Updated dependencies [f41fd3f05]
- Updated dependencies [e63f5f8b0]
- Updated dependencies [f41fd3f05]
- Updated dependencies [343b1090f]
- Updated dependencies [343b1090f]
- Updated dependencies [c12717412]
- Updated dependencies [68f2d56a2]
- Updated dependencies [343b1090f]
- Updated dependencies [343b1090f]
- Updated dependencies [c12717412]
- Updated dependencies [343b1090f]
- Updated dependencies [38970fb88]
- Updated dependencies [c12717412]
- Updated dependencies [343b1090f]
- Updated dependencies [343b1090f]
- Updated dependencies [343b1090f]
- Updated dependencies [343b1090f]
- Updated dependencies [c12717412]
- Updated dependencies [343b1090f]
- Updated dependencies [343b1090f]
- Updated dependencies [1c9160112]
- Updated dependencies [343b1090f]
- Updated dependencies [1c9160112]
- Updated dependencies [f41fd3f05]
- Updated dependencies [7fb689b73]
- Updated dependencies [1c9160112]
- Updated dependencies [343b1090f]
- Updated dependencies [f41fd3f05]
- Updated dependencies [f41fd3f05]
- Updated dependencies [2d45cc3e6]
- Updated dependencies [3ff2e90cd]
  - @logto/schemas@1.0.0
  - @logto/shared@1.0.0
  - @logto/cli@1.0.0
  - @logto/phrases-ui@1.0.0
  - @logto/phrases@1.0.0
  - @logto/connector-kit@1.1.0
  - @logto/core-kit@1.1.0

## 1.0.0-rc.3

### Patch Changes

- 5e1466f40: Allow localhost CORS when only one endpoint available
  - @logto/cli@1.0.0-rc.3

## 1.0.0-rc.2

### Major Changes

- c12717412: **Decouple users and admins**

  ## 💥 BREAKING CHANGES 💥

  Logto was using a single port to serve both normal users and admins, as well as the web console. While we continuously maintain a high level of security, it’ll still be great to decouple these components into two separate parts to keep data isolated and provide a flexible infrastructure.

  From this version, Logto now listens to two ports by default, one for normal users (`3001`), and one for admins (`3002`).

  - Nothing changed for normal users. No adaption is needed.
  - For admin users:
    - The default Admin Console URL has been changed to `http://localhost:3002/console`.
    - To change the admin port, set the environment variable `ADMIN_PORT`. For instance, `ADMIN_PORT=3456`.
    - You can specify a custom endpoint for admins by setting the environment variable `ADMIN_ENDPOINT`. For example, `ADMIN_ENDPOINT=https://admin.your-domain.com`.
    - You can now completely disable admin endpoints by setting `ADMIN_DISABLE_LOCALHOST=1` and leaving `ADMIN_ENDPOINT` unset.
    - Admin Console and admin user data are not accessible via normal user endpoints, including `localhost` and `ENDPOINT` from the environment.
    - Admin Console no longer displays audit logs of admin users. However, these logs still exist in the database, and Logto still inserts admin user logs. There is just no convenient interface to inspect them.
    - Due to the data isolation, the numbers on the dashboard may slightly decrease (admins are excluded).

  If you are upgrading from a previous version, simply run the database alteration command as usual, and we'll take care of the rest.

  > **Note** DID YOU KNOW
  >
  > Under the hood, we use the powerful Postgres feature Row-Level Security to isolate admin and user data.

### Minor Changes

- c12717412: - mask sensitive password value in audit logs
- c12717412: ## Creating your social connector with ease

  We’re excited to announce that Logto now supports standard protocols (SAML, OIDC, and OAuth2.0) for creating social connectors to integrate external identity providers. Each protocol can create multiple social connectors, giving you more control over your access needs.

  To simplify the process of configuring social connectors, we’re replacing code-edit with simple forms. SAML already supports form configuration, with other connectors coming soon. This means you don’t need to compare documents or worry about code format.

- c12717412: ## Enable connector method `getUserInfo` read and write access to DB

  Logto connectors are designed to be stateless to the extent possible and practical, but it still has some exceptions at times.

  With the recent addition of database read and write access, connectors can now store persistent information. For example, connectors can now store access tokens and refresh tokens to minimize number of requests to social vendor's APIs.

- c12717412: **Customize CSS for Sign-in Experience**

  We have put a lot of effort into improving the user sign-in experience and have provided a brand color option for the UI. However, we know that fine-tuning UI requirements can be unpredictable. While Logto is still exploring the best options for customization, we want to provide a programmatic method to unblock your development.

  You can now use the Management API `PATCH /api/sign-in-exp` with body `{ "customCss": "arbitrary string" }` to set customized CSS for the sign-in experience. You should see the value of `customCss` attached after `<title>` of the page. If the style has a higher priority, it should be able to override.

  > **Note**
  >
  > Since Logto uses CSS Modules, you may see a hash value in the `class` property of DOM elements (e.g. a `<div>` with `vUugRG_container`). To override these, you can use the `$=` CSS selector to match elements that end with a specified value. In this case, it should be `div[class$=container]`.

### Patch Changes

- Updated dependencies [c12717412]
- Updated dependencies [c12717412]
- Updated dependencies [c12717412]
- Updated dependencies [c12717412]
  - @logto/phrases@1.0.0-rc.1
  - @logto/phrases-ui@1.0.0-rc.1
  - @logto/schemas@1.0.0-rc.1
  - @logto/cli@1.0.0-rc.2
  - @logto/shared@1.0.0-rc.1

## 1.0.0-rc.1

### Patch Changes

- 51f527b0: bug fixes

  - core: fix 500 error when enabling app admin access in console
  - ui: handle required profile errors on social binding flow
  - @logto/cli@1.0.0-rc.1

## 1.0.0-rc.0

### Major Changes

- f41fd3f0: drop settings table and add systems table

  **BREAKING CHANGES**

  - core: removed `GET /settings` and `PATCH /settings` API
  - core: added `GET /configs/admin-console` and `PATCH /configs/admin-console` API
    - `/configs/*` APIs are config/key-specific now. they may have different logic per key
  - cli: change valid `logto db config` keys by removing `alterationState` and adding `adminConsole` since:
    - OIDC configs and admin console configs are tenant-level configs (the concept of "tenant" can be ignored until we officially announce it)
    - alteration state is still a system-wide config

### Minor Changes

- f41fd3f0: Replace `passcode` naming convention in the interaction APIs and main flow ui with `verificationCode`.
- f41fd3f0: Officially cleanup all deprecated `/session` APIs in core and all the related integration tests.
- f41fd3f0: - cli: use `ec` with `secp384r1` as the default key generation type
  - core: use `ES384` as the signing algorithm for EC keys
- fdb2bb48: **Streamlining the social sign-up flow**

  - detect trusted email (or phone number) from the social account
    - email (or phone number) has been registered: automatically connecting the social identity to the existing user account with a single click
    - email (or phone number) not registered: automatically sync up the user profile with the social provided email (or phone) if and only if marked as a required user profile.

- f41fd3f0: Replace the `sms` naming convention using `phone` cross logto codebase. Including Sign-in Experience types, API paths, API payload and internal variable names.
- f41fd3f0: Add support to send and verify verification code in management APIs

### Patch Changes

- Updated dependencies [f41fd3f0]
- Updated dependencies [f41fd3f0]
- Updated dependencies [f41fd3f0]
- Updated dependencies [f41fd3f0]
- Updated dependencies [f41fd3f0]
  - @logto/cli@1.0.0-rc.0
  - @logto/schemas@1.0.0-rc.0
  - @logto/shared@1.0.0-rc.0

## 1.0.0-beta.19

### Patch Changes

- Updated dependencies [df9e98dc]
  - @logto/cli@1.0.0-beta.19
  - @logto/schemas@1.0.0-beta.18
  - @logto/shared@1.0.0-beta.18

## 1.0.0-beta.18

### Major Changes

- 1c916011: Packages are now ESM.

### Minor Changes

- 1c916011: ### Features

  - Enhanced user search params #2639
  - Web hooks

  ### Improvements

  - Refactored Interaction APIs and Audit logs

### Patch Changes

- Updated dependencies [1c916011]
- Updated dependencies [1c916011]
- Updated dependencies [1c916011]
  - @logto/cli@1.0.0-beta.18
  - @logto/phrases@1.0.0-beta.17
  - @logto/phrases-ui@1.0.0-beta.17
  - @logto/schemas@1.0.0-beta.17
  - @logto/shared@1.0.0-beta.17

## 1.0.0-beta.17

## 1.0.0-beta.16

### Patch Changes

- 38970fb8: Fix a Sign-in experience bug that may block some users to sign in.
- Updated dependencies [38970fb8]
  - @logto/cli@1.0.0-beta.16
  - @logto/phrases@1.0.0-beta.16
  - @logto/schemas@1.0.0-beta.16
  - @logto/shared@1.0.0-beta.16

## 1.0.0-beta.15

### Patch Changes

- Bump connector kit version to fix "Continue" issues on sending email/sms.
- Updated dependencies
  - @logto/schemas@1.0.0-beta.15
  - @logto/cli@1.0.0-beta.15
  - @logto/shared@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- Updated dependencies [2d45cc3e]
  - @logto/schemas@1.0.0-beta.14
  - @logto/cli@1.0.0-beta.14
  - @logto/shared@1.0.0-beta.14

## 1.0.0-beta.13

### Minor Changes

- 18e3b82e: Add user suspend API endpoint

  Use `PATCH /api/users/:userId/is-suspended` to update a user's suspended state, once a user is suspended, all refresh tokens belong to this user will be revoked.

  Suspended users will get an error toast when trying to sign in.

- 2168936b: **Sign-in Experience v2**

  We are thrilled to announce the release of the newest version of the Sign-in Experience, which includes more ways to sign-in and sign-up, as well as a framework that is easier to understand and more flexible to configure in the Admin Console.

  When compared to Sign-in Experience v1, this version’s capability was expanded so that it could support a greater variety of flexible use cases. For example, now users can sign up with email verification code and sign in with email and password.

  We hope that this will be able to assist developers in delivering a successful sign-in flow, which will also be appreciated by the end users.

- 40286699: **💥 Breaking change 💥**

  Use case-insensitive strategy for searching emails

### Patch Changes

- Updated dependencies [68f2d56a]
- Updated dependencies [3ff2e90c]
  - @logto/phrases@1.0.0-beta.13
  - @logto/phrases-ui@1.0.0-beta.13
  - @logto/cli@1.0.0-beta.13
  - @logto/schemas@1.0.0-beta.13
  - @logto/shared@1.0.0-beta.13

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.0.0-beta.12](https://github.com/logto-io/logto/compare/v1.0.0-beta.11...v1.0.0-beta.12) (2022-10-19)

**Note:** Version bump only for package @logto/core

## [1.0.0-beta.11](https://github.com/logto-io/logto/compare/v1.0.0-beta.10...v1.0.0-beta.11) (2022-10-19)

### ⚠ BREAKING CHANGES

- update scripts

### Features

- **cli:** get/set db config key ([0eff1e3](https://github.com/logto-io/logto/commit/0eff1e3591129802f3e9b3286652ef6fc8619cf5))
- **core,phrases:** add GET /phrase route ([#1959](https://github.com/logto-io/logto/issues/1959)) ([7ce55a8](https://github.com/logto-io/logto/commit/7ce55a8458166d1ca7453f3f637aed202860bf6c))

### Bug Fixes

- add redirectURI validation on frontend & backend ([#1874](https://github.com/logto-io/logto/issues/1874)) ([4b0970b](https://github.com/logto-io/logto/commit/4b0970b6d8c6647a6e68bf27fe3db3aeb635768e))
- **core:** fix deletePasscodeByIds bug ([#2049](https://github.com/logto-io/logto/issues/2049)) ([11b605a](https://github.com/logto-io/logto/commit/11b605a3e7bcef5ecbe24c5a39b8a1a081a54e88))

### Miscellaneous Chores

- update scripts ([c96495a](https://github.com/logto-io/logto/commit/c96495ad4ef778a006f0307a9e0a4bf47d0bfdc7))

## [1.0.0-beta.10](https://github.com/logto-io/logto/compare/v1.0.0-beta.9...v1.0.0-beta.10) (2022-09-28)

### ⚠ BREAKING CHANGES

- **core:** update `koaAuth()` to inject detailed auth info (#1977)
- **core:** update user scopes (#1922)

### Features

- **core,phrases:** add check protected access function ([e405ef7](https://github.com/logto-io/logto/commit/e405ef7bb8fdbf01d52ef83b19350189e32a39b6))
- **core,schemas:** add phrases schema and GET /custom-phrases/:languageKey route ([#1905](https://github.com/logto-io/logto/issues/1905)) ([7242aa8](https://github.com/logto-io/logto/commit/7242aa8c2bbb70c51e9b00dd5e3aff595c3c2eff))
- **core,schemas:** migration deploy cli ([#1966](https://github.com/logto-io/logto/issues/1966)) ([7cc2f4d](https://github.com/logto-io/logto/commit/7cc2f4d14219145e562cebef41ebb3963083cc89))
- **core,schemas:** use timestamp to version migrations ([bb4bfd3](https://github.com/logto-io/logto/commit/bb4bfd3d41fdd415f68e6e13f0d4a7e8a0093933))
- **core:** add DELETE /custom-phrases/:languageKey route ([#1919](https://github.com/logto-io/logto/issues/1919)) ([c72be69](https://github.com/logto-io/logto/commit/c72be69bea639689721651b20fd559939f6c0ce6))
- **core:** add GET /custom-phrases route ([#1935](https://github.com/logto-io/logto/issues/1935)) ([5fe0cf4](https://github.com/logto-io/logto/commit/5fe0cf4257a72f96fc439132c7b5b58e07352aa3))
- **core:** add POST /session/forgot-password/{email,sms}/send-passcode ([#1963](https://github.com/logto-io/logto/issues/1963)) ([af2600d](https://github.com/logto-io/logto/commit/af2600d828bf315ce57de5813168571e7042d8de))
- **core:** add POST /session/forgot-password/{email,sms}/verify-passcode ([#1968](https://github.com/logto-io/logto/issues/1968)) ([1ea39f3](https://github.com/logto-io/logto/commit/1ea39f346367d9f300be7281a65e689bf198a65c))
- **core:** add POST /session/forgot-password/reset ([#1972](https://github.com/logto-io/logto/issues/1972)) ([acdc86c](https://github.com/logto-io/logto/commit/acdc86c8560d30a89eccb6b0f6892221ea1bc5e0))
- **core:** add PUT /custom-phrases/:languageKey route ([#1907](https://github.com/logto-io/logto/issues/1907)) ([0ae13f0](https://github.com/logto-io/logto/commit/0ae13f091b69c717cc17ed4f400f456f1737fc5c))
- **core:** add ts to interaction result ([#1917](https://github.com/logto-io/logto/issues/1917)) ([e01042c](https://github.com/logto-io/logto/commit/e01042cbcd77c486afa1ee9fc2fa5c1d2df92542))
- **core:** cannot delete custom phrase used as default language in sign-in exp ([#1951](https://github.com/logto-io/logto/issues/1951)) ([a1aef26](https://github.com/logto-io/logto/commit/a1aef26905f624569ee47e43bb3a9c9cf05b997b))
- **core:** check migration state before app start ([#1979](https://github.com/logto-io/logto/issues/1979)) ([bf1d281](https://github.com/logto-io/logto/commit/bf1d281905bcf91a09dd8330212b6db838d65344))
- **core:** deploy migration in transaction mode ([#1980](https://github.com/logto-io/logto/issues/1980)) ([9a89c1a](https://github.com/logto-io/logto/commit/9a89c1a200322c678e2b0246ed324c847e734fc6))
- **core:** machine to machine apps ([cd9c697](https://github.com/logto-io/logto/commit/cd9c6978a35d9fc3a571c7bd56c972939c49a9b5))
- **core:** save empty string as null value in DB ([#1901](https://github.com/logto-io/logto/issues/1901)) ([ecdf06e](https://github.com/logto-io/logto/commit/ecdf06ef39a177b207dc75930e96dfcf2ae12cdc))
- **core:** support base64 format `OIDC_PRIVATE_KEYS` config in `.env` file ([#1903](https://github.com/logto-io/logto/issues/1903)) ([5bdb675](https://github.com/logto-io/logto/commit/5bdb6755d2e1bf5b6a004859561d60f1103aec69))
- **core:** update migration state after db init ([f904b88](https://github.com/logto-io/logto/commit/f904b88f564110c1ed00b2fa1c7b3c1e168fc106))
- **ui:** add passwordless switch ([#1976](https://github.com/logto-io/logto/issues/1976)) ([ddb0e47](https://github.com/logto-io/logto/commit/ddb0e47950b3bd7f92af2a8a5e14b201e0a10ed7))

### Bug Fixes

- bump react sdk and essentials toolkit to support CJK characters in idToken ([2f92b43](https://github.com/logto-io/logto/commit/2f92b438644bd330fa4b8cd3698d9129ecbae282))
- **core,schemas:** move alteration types into schemas src ([#2005](https://github.com/logto-io/logto/issues/2005)) ([10c1be6](https://github.com/logto-io/logto/commit/10c1be6eb76e1cb94746aee632a421aea8d4c211))
- **core:** filter out connector-kit ([#1987](https://github.com/logto-io/logto/issues/1987)) ([f4cf89f](https://github.com/logto-io/logto/commit/f4cf89fb8deee7472d8e9bdbcb7ae7364ced1f74))
- support capital letter "Y" in command line prompt ([416f4e8](https://github.com/logto-io/logto/commit/416f4e86e390318dbb0bdb262139ca4ec72ce5fe))

### Code Refactoring

- **core:** update `koaAuth()` to inject detailed auth info ([#1977](https://github.com/logto-io/logto/issues/1977)) ([d4fc7b3](https://github.com/logto-io/logto/commit/d4fc7b3e5f4979f8419b87393bfd1af02e9a191d))
- **core:** update user scopes ([#1922](https://github.com/logto-io/logto/issues/1922)) ([8d22b5c](https://github.com/logto-io/logto/commit/8d22b5c468e5148a3815abf93de14644cdf68e8e))

## [1.0.0-beta.9](https://github.com/logto-io/logto/compare/v1.0.0-beta.8...v1.0.0-beta.9) (2022-09-07)

### ⚠ BREAKING CHANGES

- **core:** load connectors by folder (#1879)

### Features

- add Portuguese translation ([f268ecb](https://github.com/logto-io/logto/commit/f268ecb1a8d57d1e33225bec8852f3bc377dd478))
- **core:** load connectors by folder ([#1879](https://github.com/logto-io/logto/issues/1879)) ([52b9dd8](https://github.com/logto-io/logto/commit/52b9dd8569017ad7fda97a847c95ca1e391aabae))

### Bug Fixes

- fetch connectors list from npm ([#1894](https://github.com/logto-io/logto/issues/1894)) ([c6764f9](https://github.com/logto-io/logto/commit/c6764f95f78ce30148e5439cd08ff87b1608b9b5))

## [1.0.0-beta.8](https://github.com/logto-io/logto/compare/v1.0.0-beta.6...v1.0.0-beta.8) (2022-09-01)

### Features

- **connector:** add kakao connector ([#1826](https://github.com/logto-io/logto/issues/1826)) ([1f9e820](https://github.com/logto-io/logto/commit/1f9e820eb60d0034b82099fe5a9c96457e47101e))

## [1.0.0-beta.6](https://github.com/logto-io/logto/compare/v1.0.0-beta.5...v1.0.0-beta.6) (2022-08-30)

### Features

- **core:** guard session with sign-in mode ([a8a3de3](https://github.com/logto-io/logto/commit/a8a3de35443cec485a435d51b452af0f9a56ed28))

## [1.0.0-beta.5](https://github.com/logto-io/logto/compare/v1.0.0-beta.4...v1.0.0-beta.5) (2022-08-19)

### ⚠ BREAKING CHANGES

- **core,console:** remove `/me` apis (#1781)

### Features

- **core:** enable userinfo endpoint ([#1783](https://github.com/logto-io/logto/issues/1783)) ([a6bb2f7](https://github.com/logto-io/logto/commit/a6bb2f7ec239cf036c740fbee79c20c73cf6d694))
- **core:** hasura authn ([#1790](https://github.com/logto-io/logto/issues/1790)) ([87d3a53](https://github.com/logto-io/logto/commit/87d3a53b65ad18be337fffd78aaecd3483c8f33b))
- **core:** set user default roles from env ([#1793](https://github.com/logto-io/logto/issues/1793)) ([4afdf3c](https://github.com/logto-io/logto/commit/4afdf3cb4c868cc85ba1d6b155165515a431d771))

### Bug Fixes

- **core:** fix ac & ui proxy under subpath deployment ([#1761](https://github.com/logto-io/logto/issues/1761)) ([163c23b](https://github.com/logto-io/logto/commit/163c23b9bd3019e1187de9dec1a2fdd2201630f7))
- **deps:** update dependency slonik to v30 ([#1744](https://github.com/logto-io/logto/issues/1744)) ([a9f99db](https://github.com/logto-io/logto/commit/a9f99db54e8b6e8c951832d800a1eedc311234c2))

### Code Refactoring

- **core,console:** remove `/me` apis ([#1781](https://github.com/logto-io/logto/issues/1781)) ([2c6171c](https://github.com/logto-io/logto/commit/2c6171c2f97b5122c13dd959f507399b9a9d6aa4))

## [1.0.0-beta.4](https://github.com/logto-io/logto/compare/v1.0.0-beta.3...v1.0.0-beta.4) (2022-08-11)

### ⚠ BREAKING CHANGES

- **core:** use comma separated values as a string array in the env file (#1762)

### Features

- **core,schemas:** add application secret ([#1715](https://github.com/logto-io/logto/issues/1715)) ([543ee04](https://github.com/logto-io/logto/commit/543ee04f53f81b41b0669f0ac5773fc67d500c0c))
- **core:** support signing key rotation ([#1732](https://github.com/logto-io/logto/issues/1732)) ([00bab4c](https://github.com/logto-io/logto/commit/00bab4c09582797c31d9bc5c7fe6d3c4b44a2f36))
- **core:** use comma separated values as a string array in the env file ([#1762](https://github.com/logto-io/logto/issues/1762)) ([f6db981](https://github.com/logto-io/logto/commit/f6db981600fd16a860262336ad88d886ca502628))

### Bug Fixes

- **deps:** update dependency slonik to v29 ([#1700](https://github.com/logto-io/logto/issues/1700)) ([21a0c8f](https://github.com/logto-io/logto/commit/21a0c8f635cd561417dd23bca1d899771da6321a))

## [1.0.0-beta.3](https://github.com/logto-io/logto/compare/v1.0.0-beta.2...v1.0.0-beta.3) (2022-08-01)

### Features

- **connector:** azure active directory connector added ([#1662](https://github.com/logto-io/logto/issues/1662)) ([875a828](https://github.com/logto-io/logto/commit/875a82883161b79b11873bcfce2856e7b84502b4))
- **phrases:** tr language ([#1707](https://github.com/logto-io/logto/issues/1707)) ([411a8c2](https://github.com/logto-io/logto/commit/411a8c2fa2bfb16c4fef5f0a55c3c1dc5ead1124))

## [1.0.0-beta.2](https://github.com/logto-io/logto/compare/v1.0.0-beta.1...v1.0.0-beta.2) (2022-07-25)

### Features

- **core:** api GET /me ([#1650](https://github.com/logto-io/logto/issues/1650)) ([4bf6483](https://github.com/logto-io/logto/commit/4bf6483ff4674052d4b5d00d647c0c408b3ecc7f))
- **core:** refresh token rotation reuse interval ([#1617](https://github.com/logto-io/logto/issues/1617)) ([bb245ad](https://github.com/logto-io/logto/commit/bb245adbb917dd066db2fe9cfbdbe102394e2c0e))
- **core:** support integration test env config ([#1619](https://github.com/logto-io/logto/issues/1619)) ([708523e](https://github.com/logto-io/logto/commit/708523ed5287683cc23c6a93e01fe55dbd838e8c))

### Bug Fixes

- **core:** resolve some core no-restricted-syntax lint error ([#1606](https://github.com/logto-io/logto/issues/1606)) ([c56ddec](https://github.com/logto-io/logto/commit/c56ddec84ade4da1385d9821a1149375a70167dd))
- **deps:** update dependency koa-router to v12 ([#1596](https://github.com/logto-io/logto/issues/1596)) ([6e96d73](https://github.com/logto-io/logto/commit/6e96d73a7c187c5dd25a7977654387ad2f33f3b2))

## [1.0.0-beta.1](https://github.com/logto-io/logto/compare/v1.0.0-beta.0...v1.0.0-beta.1) (2022-07-19)

### Features

- **core:** add response guard ([#1542](https://github.com/logto-io/logto/issues/1542)) ([6c39790](https://github.com/logto-io/logto/commit/6c397901805b01613df71eecaa06d3d84d0b606a))

## [1.0.0-beta.0](https://github.com/logto-io/logto/compare/v1.0.0-alpha.4...v1.0.0-beta.0) (2022-07-14)

### Features

- **core:** add admin guard to signin ([#1523](https://github.com/logto-io/logto/issues/1523)) ([3e76de0](https://github.com/logto-io/logto/commit/3e76de0ac9ed1be5ad3903fc1c3863673014d9c2))
- **core:** read connector packages env ([#1478](https://github.com/logto-io/logto/issues/1478)) ([adadcbe](https://github.com/logto-io/logto/commit/adadcbe21619da325673ef3f96f1ddc1a073540d))

### Bug Fixes

- **connector:** fix connector getConfig and validateConfig type ([#1530](https://github.com/logto-io/logto/issues/1530)) ([88a54aa](https://github.com/logto-io/logto/commit/88a54aaa9ebce419c149a33150a4927296cb705b))
- **connector:** passwordless connector send test msg with unsaved config ([#1539](https://github.com/logto-io/logto/issues/1539)) ([0297f6c](https://github.com/logto-io/logto/commit/0297f6c52f7b5d730de44fbb08f88c2e9b951874))
- **connector:** refactor ConnectorInstance as class ([#1541](https://github.com/logto-io/logto/issues/1541)) ([6b9ad58](https://github.com/logto-io/logto/commit/6b9ad580ae86fbcc100a100aab1d834090e682a3))
- **ui,core:** fix i18n issue ([#1548](https://github.com/logto-io/logto/issues/1548)) ([6b58d8a](https://github.com/logto-io/logto/commit/6b58d8a1610b1b75155d873e8898786d2b723ec6))

## [1.0.0-alpha.4](https://github.com/logto-io/logto/compare/v1.0.0-alpha.3...v1.0.0-alpha.4) (2022-07-08)

### Features

- **connector:** connector error handler, throw errmsg on general errors ([#1458](https://github.com/logto-io/logto/issues/1458)) ([7da1de3](https://github.com/logto-io/logto/commit/7da1de33e97de4aeeec9f9b6cea59d1bf90ba623))
- expose zod error ([#1474](https://github.com/logto-io/logto/issues/1474)) ([81b63f0](https://github.com/logto-io/logto/commit/81b63f07bb412abf1f2b42059bac2ffcfc86272c))

### Bug Fixes

- **core:** add session check ([#1453](https://github.com/logto-io/logto/issues/1453)) ([78e06d5](https://github.com/logto-io/logto/commit/78e06d5c7f458d9174f4d057ba83f738717510f5))

## [1.0.0-alpha.3](https://github.com/logto-io/logto/compare/v1.0.0-alpha.2...v1.0.0-alpha.3) (2022-07-07)

### Features

- **core:** append additional yaml responses to swagger.json ([#1407](https://github.com/logto-io/logto/issues/1407)) ([100bffb](https://github.com/logto-io/logto/commit/100bffbc6aa51478bda432ba01491a708bdcd172))

### Bug Fixes

- **core,ui:** remove todo comments ([#1454](https://github.com/logto-io/logto/issues/1454)) ([d5d6c5e](https://github.com/logto-io/logto/commit/d5d6c5ed083364dabaa0220deaa6a22e0350d146))
- **deps:** update dependency koa-router to v11 ([#1406](https://github.com/logto-io/logto/issues/1406)) ([ff6f223](https://github.com/logto-io/logto/commit/ff6f2235eaa2a146f11de9299e38fb1b7fae9bc6))

## [1.0.0-alpha.2](https://github.com/logto-io/logto/compare/v1.0.0-alpha.1...v1.0.0-alpha.2) (2022-07-07)

**Note:** Version bump only for package @logto/core

## [1.0.0-alpha.1](https://github.com/logto-io/logto/compare/v1.0.0-alpha.0...v1.0.0-alpha.1) (2022-07-05)

### Bug Fixes

- **core:** do not titlize tags of .well-known APIs ([#1412](https://github.com/logto-io/logto/issues/1412)) ([5559fb1](https://github.com/logto-io/logto/commit/5559fb10c33932300d9f863cb3f57c48c504acdc))

## [1.0.0-alpha.0](https://github.com/logto-io/logto/compare/v0.1.2-alpha.5...v1.0.0-alpha.0) (2022-07-04)

**Note:** Version bump only for package @logto/core

### [0.1.2-alpha.5](https://github.com/logto-io/logto/compare/v0.1.2-alpha.4...v0.1.2-alpha.5) (2022-07-03)

**Note:** Version bump only for package @logto/core

### [0.1.2-alpha.4](https://github.com/logto-io/logto/compare/v0.1.2-alpha.3...v0.1.2-alpha.4) (2022-07-03)

**Note:** Version bump only for package @logto/core

### [0.1.2-alpha.3](https://github.com/logto-io/logto/compare/v0.1.2-alpha.2...v0.1.2-alpha.3) (2022-07-03)

### Features

- **core:** auto sign-out ([#1369](https://github.com/logto-io/logto/issues/1369)) ([6c32340](https://github.com/logto-io/logto/commit/6c323403b391ac09100aad87e7c9f59b588bdd45))

### [0.1.2-alpha.2](https://github.com/logto-io/logto/compare/v0.1.2-alpha.1...v0.1.2-alpha.2) (2022-07-02)

**Note:** Version bump only for package @logto/core

### [0.1.2-alpha.1](https://github.com/logto-io/logto/compare/v0.1.2-alpha.0...v0.1.2-alpha.1) (2022-07-02)

**Note:** Version bump only for package @logto/core

### [0.1.2-alpha.0](https://github.com/logto-io/logto/compare/v0.1.1-alpha.0...v0.1.2-alpha.0) (2022-07-02)

**Note:** Version bump only for package @logto/core

### [0.1.1-alpha.0](https://github.com/logto-io/logto/compare/v0.1.0-internal...v0.1.1-alpha.0) (2022-07-01)

### Features

- **ac:** implement admin console welcome page ([#1139](https://github.com/logto-io/logto/issues/1139)) ([b42f4ba](https://github.com/logto-io/logto/commit/b42f4ba1ff11c769efece9f5cea75014924516fc))
- **connector-alipay-native:** add Alipay Native connector ([#873](https://github.com/logto-io/logto/issues/873)) ([9589aea](https://github.com/logto-io/logto/commit/9589aeafec8592531aa1dfe598ca6cec7325eded))
- **connector-sendgrid-email:** add sendgrid email connector ([#850](https://github.com/logto-io/logto/issues/850)) ([b887655](https://github.com/logto-io/logto/commit/b8876558275e28ca921d4eeea6c38f8559810a11))
- **connector-twilio-sms:** add twilio sms connector ([#881](https://github.com/logto-io/logto/issues/881)) ([d7ce13d](https://github.com/logto-io/logto/commit/d7ce13d260ec79e0c0f68bf3068cb9c79adf5273))
- **connector:** apple ([#966](https://github.com/logto-io/logto/issues/966)) ([7400ed8](https://github.com/logto-io/logto/commit/7400ed8896fdceda6165a0540413efb4e3a47438))
- **connectors:** handle authorization callback parameters in each connector respectively ([#1166](https://github.com/logto-io/logto/issues/1166)) ([097aade](https://github.com/logto-io/logto/commit/097aade2e2e1b1ea1531bcb4c1cca8d24961a9b9))
- **console,core:** hide admin user ([#1182](https://github.com/logto-io/logto/issues/1182)) ([9194a6e](https://github.com/logto-io/logto/commit/9194a6ee547e2eb83ec106a834409c33644481e5))
- **console:** add column lastSignIn in user management ([#679](https://github.com/logto-io/logto/issues/679)) ([a0b4b98](https://github.com/logto-io/logto/commit/a0b4b98c35ff08c2df0863e4bc2110386fc54aee))
- **console:** dark logo ([#860](https://github.com/logto-io/logto/issues/860)) ([664a218](https://github.com/logto-io/logto/commit/664a2180a51b577fb517661cf0d7efb1374f3858))
- **console:** sie form reorg ([#1218](https://github.com/logto-io/logto/issues/1218)) ([2c41334](https://github.com/logto-io/logto/commit/2c413341d1c515049faa130416f7a5e591d10e8a))
- **console:** support persisting get-started progress in settings config ([43b2309](https://github.com/logto-io/logto/commit/43b2309c994b2eb8b1b8f1c12893eb66b5ce1d95))
- **core,connectors:** update Aliyun logo and add logo_dark to Apple, Github ([#1194](https://github.com/logto-io/logto/issues/1194)) ([98f8083](https://github.com/logto-io/logto/commit/98f808320b1c79c51f8bd6f49e35ca44363ea560))
- **core,console:** change admin user password ([#1268](https://github.com/logto-io/logto/issues/1268)) ([a4d0a94](https://github.com/logto-io/logto/commit/a4d0a940bdabb213866407afb6c064b6740ce593))
- **core,console:** connector platform tabs ([#887](https://github.com/logto-io/logto/issues/887)) ([65fb36c](https://github.com/logto-io/logto/commit/65fb36ce3fd021cd44aeff95c4a01e75fe1352e7))
- **core,console:** social connector targets ([#851](https://github.com/logto-io/logto/issues/851)) ([127664a](https://github.com/logto-io/logto/commit/127664a62f1b1c794569b7fe9d0bfceb7b97dc74))
- **core,schemas:** koaLogSession middleware ([#767](https://github.com/logto-io/logto/issues/767)) ([4e60446](https://github.com/logto-io/logto/commit/4e6044641190faaa2ee4f8d4765118e381df8a30))
- **core,schemas:** log IP and user agent ([#682](https://github.com/logto-io/logto/issues/682)) ([0ecb7e4](https://github.com/logto-io/logto/commit/0ecb7e4d2fe869ada46cc39e0fef98d2240cb1b2))
- **core,schemas:** log token exchange success ([#809](https://github.com/logto-io/logto/issues/809)) ([3b048a8](https://github.com/logto-io/logto/commit/3b048a80a374ff720a5afe3b35f007b31fddd576))
- **core,schemas:** save application id that the user first consented ([#688](https://github.com/logto-io/logto/issues/688)) ([4521c3c](https://github.com/logto-io/logto/commit/4521c3c8d17becb6b322fc0128fff992f34d2a0d))
- **core,shared:** get /dashboard/users/active ([#953](https://github.com/logto-io/logto/issues/953)) ([1420bb2](https://github.com/logto-io/logto/commit/1420bb28cec9c0e20b4d0645a58e436135f87c83))
- **core:** add admin role validation to the koaAuth ([#920](https://github.com/logto-io/logto/issues/920)) ([cf360b9](https://github.com/logto-io/logto/commit/cf360b9c15594b0923c79adf3a401e29d84fad23))
- **core:** add custom claims to id token ([#911](https://github.com/logto-io/logto/issues/911)) ([9ccda93](https://github.com/logto-io/logto/commit/9ccda932a45816be2089d3e58c8e91f55b9ecce9))
- **core:** add etag for settings api ([#1011](https://github.com/logto-io/logto/issues/1011)) ([d4f38bc](https://github.com/logto-io/logto/commit/d4f38bce2b016ddd4e6d5f260e04c7e0f4f312f7))
- **core:** add phone number and email mask ([#891](https://github.com/logto-io/logto/issues/891)) ([67f080e](https://github.com/logto-io/logto/commit/67f080e8623de0417436f9897f1179e6cdc62130))
- **core:** add role table seed ([#1145](https://github.com/logto-io/logto/issues/1145)) ([837ad52](https://github.com/logto-io/logto/commit/837ad523cef4a41ab9fdddfe7a92b6ed074114a0))
- **core:** add sign-in-mode ([#1132](https://github.com/logto-io/logto/issues/1132)) ([f640dad](https://github.com/logto-io/logto/commit/f640dad52f2e75620b392114673860138e1aca2c))
- **core:** add smtp connector ([#1131](https://github.com/logto-io/logto/issues/1131)) ([f8710e1](https://github.com/logto-io/logto/commit/f8710e147d1299a53598e68188044a5f25caf2e3))
- **core:** add socialConnectors details for get sign-in-settings ([#804](https://github.com/logto-io/logto/issues/804)) ([7a922cb](https://github.com/logto-io/logto/commit/7a922cbd331b45443f7f19a8af3dcd9156453079))
- **core:** add switch of enabling object fully replace when updating DB ([#1107](https://github.com/logto-io/logto/issues/1107)) ([efa9491](https://github.com/logto-io/logto/commit/efa9491749f6702ba0d15ab50818e8a9622fdd90))
- **core:** add welcome route ([#1080](https://github.com/logto-io/logto/issues/1080)) ([f6f562a](https://github.com/logto-io/logto/commit/f6f562a8ba2c67793246eded995285eb5b68c1c7))
- **core:** align connector error handler middleware with ConnectorErrorCodes ([#1063](https://github.com/logto-io/logto/issues/1063)) ([1b8190a](https://github.com/logto-io/logto/commit/1b8190addfd33bf9a317f991023984a2efdb6796))
- **core:** any-type parameter shows empty object in swagger example ([#1110](https://github.com/logto-io/logto/issues/1110)) ([7339a85](https://github.com/logto-io/logto/commit/7339a85a1bb4f1a8c69a05fb5bfd61f154b24eb7))
- **core:** append page and page_size to the query parameters in swagger.json ([#1120](https://github.com/logto-io/logto/issues/1120)) ([a262999](https://github.com/logto-io/logto/commit/a26299941f71fd6cae51380c05a9e49f4fae2084))
- **core:** convert route guards to swagger.json ([#1047](https://github.com/logto-io/logto/issues/1047)) ([3145c9b](https://github.com/logto-io/logto/commit/3145c9b34824e9107a98625dc2998f605a936ae8))
- **core:** convert Zod union, literal and string guards to OpenAPI schemas ([#1126](https://github.com/logto-io/logto/issues/1126)) ([511012d](https://github.com/logto-io/logto/commit/511012da92bf1cae9e8429b343f4554b8c4230f0))
- **core:** cookie keys configuration ([#902](https://github.com/logto-io/logto/issues/902)) ([17c63cd](https://github.com/logto-io/logto/commit/17c63cd2d9fe5f3f66fe2404a7358f0d8524e667))
- **core:** dau curve contains 0 count points ([#1105](https://github.com/logto-io/logto/issues/1105)) ([75ac874](https://github.com/logto-io/logto/commit/75ac874a2d02e308d6a63f4925e3f9b2c3377b8d))
- **core:** disable introspection feature ([#886](https://github.com/logto-io/logto/issues/886)) ([b2ac2c1](https://github.com/logto-io/logto/commit/b2ac2c14eead0fba45dec90115f75dd2074e04ee))
- **core:** empty path sould redirect to the console page ([#915](https://github.com/logto-io/logto/issues/915)) ([207c404](https://github.com/logto-io/logto/commit/207c404aebd062f2f46742748ed08c5d97368dbc))
- **core:** expose connector and metadata from sendPasscode ([#806](https://github.com/logto-io/logto/issues/806)) ([0ea5513](https://github.com/logto-io/logto/commit/0ea55134a92252a00f6b3532cdde71ae96979452))
- **core:** fix connectors' initialization ([c6f2546](https://github.com/logto-io/logto/commit/c6f2546126ec48da0ef28f939a062c844c03b2b7))
- **core:** get /dashboard/users/new ([#940](https://github.com/logto-io/logto/issues/940)) ([45a9777](https://github.com/logto-io/logto/commit/45a977790eca01b212f51047d5636ff882873dd8))
- **core:** get /dashboard/users/total ([#936](https://github.com/logto-io/logto/issues/936)) ([c4bb0de](https://github.com/logto-io/logto/commit/c4bb0de7d426055b3634d8e4dace5cface7f2f0f))
- **core:** get /logs ([#823](https://github.com/logto-io/logto/issues/823)) ([4ffd4c0](https://github.com/logto-io/logto/commit/4ffd4c048028567f701e5a3d6a507907b63a0151))
- **core:** get /logs/:id ([#934](https://github.com/logto-io/logto/issues/934)) ([bddf47b](https://github.com/logto-io/logto/commit/bddf47bf90213397688f3566f0018029e5959709))
- **core:** grantErrorListener for logging token exchange error ([#894](https://github.com/logto-io/logto/issues/894)) ([797344f](https://github.com/logto-io/logto/commit/797344f6f5e3b64e1d8861eeeac0d18cb59032f2))
- **core:** grantRevokedListener for logging revocation of access and refresh token ([#900](https://github.com/logto-io/logto/issues/900)) ([e5196fc](https://github.com/logto-io/logto/commit/e5196fc31dc1c4ec8086c9df2d1cc8f5486af380))
- **core:** identities key should use target not connectorId ([#1115](https://github.com/logto-io/logto/issues/1115)) ([41e37a7](https://github.com/logto-io/logto/commit/41e37a79955ac4f6437c4e52c1cf3f74adaad811)), closes [#1134](https://github.com/logto-io/logto/issues/1134)
- **core:** log error body ([#1065](https://github.com/logto-io/logto/issues/1065)) ([2ba1121](https://github.com/logto-io/logto/commit/2ba11215edc8bc83efcd41e1587b53fddc5bb101))
- **core:** log sending passcode with connector id ([#824](https://github.com/logto-io/logto/issues/824)) ([82c7138](https://github.com/logto-io/logto/commit/82c7138683f1027a227b3939d7516e0912773fe5))
- **core:** make GET /api/swagger.json contain all api routes ([#1008](https://github.com/logto-io/logto/issues/1008)) ([8af2f95](https://github.com/logto-io/logto/commit/8af2f953cf826cc5c72c0b7a0ae30d50b8caa6d9))
- **core:** order logs by created_at desc ([#993](https://github.com/logto-io/logto/issues/993)) ([2ae4e2e](https://github.com/logto-io/logto/commit/2ae4e2eccfd3699516d4d192f42607fea2b56623))
- **core:** register with admin role ([#1140](https://github.com/logto-io/logto/issues/1140)) ([4f32ad3](https://github.com/logto-io/logto/commit/4f32ad3a511985b1ccb8706cff3b604c86a7d50b))
- **core:** remove code redundancy ([d989785](https://github.com/logto-io/logto/commit/d98978565864852b4885ecf5f4d2fb1fa807601c))
- **core:** remove unnecessary variable check and unused route ([#1084](https://github.com/logto-io/logto/issues/1084)) ([bcc05e5](https://github.com/logto-io/logto/commit/bcc05e521d3b0017421b7a3ae30a7e5e2b015b87))
- **core:** separate social sign-in api ([#735](https://github.com/logto-io/logto/issues/735)) ([e71cf7e](https://github.com/logto-io/logto/commit/e71cf7ea67dbd22eac6a3aa12aa20687c00aa7e6))
- **core:** serve connector logo ([#931](https://github.com/logto-io/logto/issues/931)) ([5b44b71](https://github.com/logto-io/logto/commit/5b44b7194ed4f98c6c2e77aae828a39b477b6010))
- **core:** set claims for `profile` scope ([#1013](https://github.com/logto-io/logto/issues/1013)) ([7781d49](https://github.com/logto-io/logto/commit/7781d496676cc233b4d62214fa11e9fdfda21929))
- **core:** update connector db schema ([#732](https://github.com/logto-io/logto/issues/732)) ([8e1533a](https://github.com/logto-io/logto/commit/8e1533a70267d459feea4e5174296b17bef84d48))
- **demo-app:** implementation ([#982](https://github.com/logto-io/logto/issues/982)) ([7f4f4f8](https://github.com/logto-io/logto/commit/7f4f4f84addf8a25c3d30f1ac3ceeef460afcf17))
- **demo-app:** implementation (3/3) ([#1021](https://github.com/logto-io/logto/issues/1021)) ([91e2f05](https://github.com/logto-io/logto/commit/91e2f055f2eb75ef8846b02d0d211adbbb898b41))
- **native-connectors:** pass random state to native connector sdk ([#922](https://github.com/logto-io/logto/issues/922)) ([9679620](https://github.com/logto-io/logto/commit/96796203dd4247d7ecdee044f13f3d57f04ca461))
- remove target, platform from connector schema and add id to metadata ([#930](https://github.com/logto-io/logto/issues/930)) ([054b0f7](https://github.com/logto-io/logto/commit/054b0f7b6a6dfed66540042ea69b0721126fe695))
- update field check rules ([#854](https://github.com/logto-io/logto/issues/854)) ([85a407c](https://github.com/logto-io/logto/commit/85a407c5f6f76fed0513acd6fb41943413935b5a))
- use user level custom data to save preferences ([#1045](https://github.com/logto-io/logto/issues/1045)) ([f2b44b4](https://github.com/logto-io/logto/commit/f2b44b49f9763b365b0062000146fee2b8df72a9))

### Bug Fixes

- `lint:report` script ([#730](https://github.com/logto-io/logto/issues/730)) ([3b17324](https://github.com/logto-io/logto/commit/3b17324d189b2fe47985d0bee8b37b4ef1dbdd2b))
- **connector-wechat-native:** fix wechat-native target ([#820](https://github.com/logto-io/logto/issues/820)) ([ab6c124](https://github.com/logto-io/logto/commit/ab6c1246207fd191b1db27d172500a5e7a2d8050))
- connectors platform ([#925](https://github.com/logto-io/logto/issues/925)) ([16ec018](https://github.com/logto-io/logto/commit/16ec018b711baeec28a22a7780370044c230bd24))
- **console,core:** only show enabled connectors in sign in methods ([#988](https://github.com/logto-io/logto/issues/988)) ([4768181](https://github.com/logto-io/logto/commit/4768181bf77261eb84a1c4cb903fa0a22765d837))
- **console:** update terms of use ([#1122](https://github.com/logto-io/logto/issues/1122)) ([9262a6f](https://github.com/logto-io/logto/commit/9262a6f3beb7c2c46708453ce7d667dc5b39da8e))
- **console:** update user data ([#1184](https://github.com/logto-io/logto/issues/1184)) ([a3d3a79](https://github.com/logto-io/logto/commit/a3d3a79dd9c93c2bd23af78da1eb45de81642c3f))
- **core,console:** delete specific user identities by target ([#1176](https://github.com/logto-io/logto/issues/1176)) ([ad86bc8](https://github.com/logto-io/logto/commit/ad86bc8e120e571268cffbb45fe3c8253c1207fe))
- **core:** align jsonb replace mode ([#1138](https://github.com/logto-io/logto/issues/1138)) ([3cf34b5](https://github.com/logto-io/logto/commit/3cf34b59112a2d20cdc1f1dfc0d2802a27c886c2))
- **core:** allow empty condition in logs ([#991](https://github.com/logto-io/logto/issues/991)) ([2819859](https://github.com/logto-io/logto/commit/28198590faa16b010dfb8050738a1f9a60f26bd9))
- **core:** catch interaction not found error ([#827](https://github.com/logto-io/logto/issues/827)) ([38ceae7](https://github.com/logto-io/logto/commit/38ceae78536fadabd1abfb845c3172908d4662b4))
- **core:** disabled session check for preview mode ([#867](https://github.com/logto-io/logto/issues/867)) ([82674ee](https://github.com/logto-io/logto/commit/82674eea885e6819213f10833b6a5a66dec9f6ac))
- **core:** fix connector readme and configTemplate content parsing ([#1267](https://github.com/logto-io/logto/issues/1267)) ([05db124](https://github.com/logto-io/logto/commit/05db12492c98c42b760a86a339838ee4b6d5ca6d))
- **core:** fix preview session not found bug ([#970](https://github.com/logto-io/logto/issues/970)) ([545a392](https://github.com/logto-io/logto/commit/545a3929e4e0bd8853c142ec5ca27520ba428da1))
- **core:** koaAuth should return 403 instead of 401 on non-admin role ([ee16eeb](https://github.com/logto-io/logto/commit/ee16eeb9662d99d04a8d2c2770f89f0641f1e743))
- **core:** prevent session lost for bind social ([#948](https://github.com/logto-io/logto/issues/948)) ([077ed12](https://github.com/logto-io/logto/commit/077ed120f09cdfdb81e95cbb434488569f87bfd1))
- **core:** remove ESM declaration ([#687](https://github.com/logto-io/logto/issues/687)) ([e61dba9](https://github.com/logto-io/logto/commit/e61dba90a815f8bd2ab72861c7e8bcefcfcc4b0d))
- **core:** remove name regex ([#1109](https://github.com/logto-io/logto/issues/1109)) ([a790248](https://github.com/logto-io/logto/commit/a790248c091e444614652b08b05686e9934cb639))
- **core:** remove unavailable social sign in targets on save ([#1201](https://github.com/logto-io/logto/issues/1201)) ([012562e](https://github.com/logto-io/logto/commit/012562e2a8226525b4d4b8c80eb092b1780e0221))
- **core:** revert add custom claims to id token ([#919](https://github.com/logto-io/logto/issues/919)) ([fe99928](https://github.com/logto-io/logto/commit/fe99928a41e1987f7fd078b711c9a0bb2c86e5c9))
- **core:** set module in base config ([#685](https://github.com/logto-io/logto/issues/685)) ([d108f4b](https://github.com/logto-io/logto/commit/d108f4b8833ea86ccfe74b2165e844493f738da4))
- **core:** settings api should not throw session not found error ([#1157](https://github.com/logto-io/logto/issues/1157)) ([e0793fa](https://github.com/logto-io/logto/commit/e0793facb92d0b10a0c52e3346f4fd4ad81662cd))
- **core:** signing in with a non-existing username should throw invalid credentials ([#1239](https://github.com/logto-io/logto/issues/1239)) ([53781d6](https://github.com/logto-io/logto/commit/53781d619dedc4e51d87d4ad917d0dbfcc1510d9))
- **core:** social user info in session ([#794](https://github.com/logto-io/logto/issues/794)) ([74f2940](https://github.com/logto-io/logto/commit/74f2940398ecdfe00f0d8306f01451d859cff186))
- **core:** update proxy guard middleware ([#963](https://github.com/logto-io/logto/issues/963)) ([909535f](https://github.com/logto-io/logto/commit/909535f4af95b40ac8714a92afb5cbd48f4fa47b))
- **core:** update role names ([#913](https://github.com/logto-io/logto/issues/913)) ([d659995](https://github.com/logto-io/logto/commit/d65999514f9d3d516bc18e1e0396eff8b42daa50))
- **core:** update roleNames to role_names to resolve 401 errors ([5a1fa14](https://github.com/logto-io/logto/commit/5a1fa14a981cba0fa7314941902a8d017fad42f3))
- **core:** update timestamp field with millisecond precision ([#677](https://github.com/logto-io/logto/issues/677)) ([7278ba4](https://github.com/logto-io/logto/commit/7278ba40958ca57468e562a6978c25e6c993dd20))
- delete custom domain ([#737](https://github.com/logto-io/logto/issues/737)) ([8a48fb6](https://github.com/logto-io/logto/commit/8a48fb6225f9850aeec7917a54d849fd9a88254e))
- **ui:** fix sign-in not found bug ([#841](https://github.com/logto-io/logto/issues/841)) ([5d34442](https://github.com/logto-io/logto/commit/5d34442018d0577ff3f90d57008d2af5d4f5b54b))
