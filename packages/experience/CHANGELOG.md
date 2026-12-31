# Change Log

## 1.26.0

### Minor Changes

- afa703a: support FCaptcha as a self-hosted CAPTCHA provider

  [FCaptcha](https://docs.webdecoy.com/fcaptcha/quickstart/) checks for bots in the background without asking users to solve a visual puzzle.

  In Console > Security > CAPTCHA, select FCaptcha, enter your instance endpoint, site key, and verification secret, then enable CAPTCHA. You can also configure the provider through `PUT /api/captcha-provider` with `type: "FCaptcha"`.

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

- 6bb7857: support OIDC `prompt=select_account` for single-session account selection

  When an authorization request includes `prompt=select_account` and an active session exists, users can confirm continuing with the current account (preserving the original `auth_time` while still applying consent and authentication requirements) or choose to use another account, which signs out and replaces the current session when signing in with a different account. Without an active session, Logto proceeds directly to standard sign-in.

- e75bac3: show returning users the sign-in method they used last time

  Turn on **Show last sign-in method** in Logto Console, under the advanced options of the sign-up and sign-in settings, or set `showLastSignInMethod` with `PATCH /api/sign-in-exp`. It is off by default.

  When more than one sign-in method is available, the sign-in page marks the one last used for the application in that browser, such as a social provider, passkey, enterprise SSO, or email. The browser stores only the type of method and the social connector ID, never the email address, phone number, or username.

  For custom sign-in pages, `POST /api/experience/submit` returns the method as `signInMethod` when the setting is on.

### Patch Changes

- db0aa5c: fix the social and enterprise SSO callback pages failing when a query parameter contains a percent sign

  The callback parameters were URL-decoded twice, so an authorization code or error description with a literal `%` crashed the page, and a value such as `a%2Bb` reached the connector as `a+b`.

- c88d5ad: fix the default country calling code of the phone number input for Arabic, Czech and Swedish

  Arabic defaulted to Argentina (+54), Czech to the United States (+1) and Swedish to El Salvador (+503). They now default to Egypt (+20), Czechia (+420) and Sweden (+46). A region in the language tag, such as `es-MX`, still takes precedence.

- aa95849: skip the completed extra profile page when going back from MFA setup during registration
- 2829081: fix username registration from the identifier register first screen landing on an error page instead of the password page

  When a username-only sign-up with a required password started from `first_screen=identifier:register`, submitting the username navigated to a page that does not exist. It now opens the password page, as registration from the main register page does.

- 86a50ad: ignore keyboard actions during IME composition in interactive inputs and controls
- b9d58a0: keep the requested language and organization when a sign-in page is reloaded

  Reloading a hosted sign-in or registration page, or returning from a social or enterprise SSO provider, dropped the `ui_locales` and `organization_id` of the authentication request, so the page switched to the default language and lost the organization branding. Both values are now kept until the next authentication request. The page is also rendered on the server in the language requested by `ui_locales`.

- e855929: make text links that trigger an action reachable by keyboard on the sign-in pages

  Links such as "Single Sign-On", "Forgot your password?" and "Resend verification code" were skipped when moving through the page with Tab. They can now be focused with Tab and activated with Enter or Space, and screen readers announce them as buttons.

- 67fe972: fix the word order of the single sign-on prompt on the sign-in and registration pages in Japanese and other languages

  Both pages now use the full sentence phrase `description.use_single_sign_on` instead of combining `description.use` and `action.single_sign_on`. Tenants that customized `description.use` or `action.single_sign_on` for this prompt will need to customize `description.use_single_sign_on` instead (other buttons and titles continue to use `action.single_sign_on`). Custom (non-built-in) languages will display the English sentence until `description.use_single_sign_on` is translated.

- c81d726: prevent each digit from using up a verification attempt when re-entering a sign-in code
- e75bac3: fix passkey wording, blank social connector names, and SSO-only spacing on the sign-in page

  - Spanish and Russian now say "Passkey" for passkeys. They used the word for "password" before.
  - A social connector whose name is blank in the current language now shows its English name on the button.
  - When enterprise SSO is the only sign-in method and users must agree to the terms, the checkbox now has more space below it.

- b0728b7: pressing Enter on a Terms of Use or Privacy Policy link now opens the document without changing the agreement checkbox
- c49bebe: avoid unnecessary CAPTCHA challenges during sign-in and account setup

  - When all sign-in methods lead to the password screen, CAPTCHA now appears only on that screen.
  - Users no longer need to solve an extra CAPTCHA when verifying an email address or phone number to complete their profile.

- 7d0db86: reset social and enterprise SSO sign-in button loading state when a native sign-in sheet is dismissed or the page returns

  On iOS and macOS Safari, tapping "Continue with Apple" opens Apple's native sign-in sheet over the current page without navigating away. Dismissing the sheet without signing in, or returning to the sign-in page from the browser's back-forward cache, previously left the button spinning and the page unresponsive until reloaded. The loading state now clears so the user can retry or choose another sign-in method.

- a788101: fix enterprise SSO stopping with an error when an application requests `acr_values`

  When an application requested an authentication context through `acr_values`, enterprise SSO users could not get past the callback page:

  - An existing user was sent back to the sign-in page with an error message instead of being asked to verify, or set up, the sign-in method the requested context needs.
  - A new user who had to set up an MFA factor to reach the requested context was left on the callback page with an error message.

  The enterprise SSO callback now opens the page the response asks for, as the other sign-in methods do.

- e77d38c: fix the social and enterprise SSO callback landing on an unusable sign-in page when the session has expired

  When the user came back from the identity provider after the interaction had expired, the callback page navigated to the hosted sign-in page on the client side. That page cannot work without a session, and the unknown session redirect URL of the sign-in experience was ignored. The callback now leaves through the same path as any other arrival without a session: the unknown session redirect URL when one is set, the unknown session page otherwise.

- f69629c: fix sign-in getting stuck when the user goes back during the steps an application requires through `acr_values`

  When an application requested an authentication context through `acr_values`, a user who chose a verification method, verified it, and then pressed the browser's Back button on the next page could not finish signing in:

  - On the profile completion page, the trusted device page, or an MFA page required by the tenant's own MFA policy, going back showed the "No verification method available" page.
  - On the MFA setup page, when the requested context needs a new factor, going back showed the "Session not found" page.

  Going back now returns the user to the step that is still required.

- da29f0f: ask users to agree to the terms on every sign-in path that requires it

  - When users must agree on both registration and sign-in, direct enterprise SSO sign-in, Google One Tap, and passkey sign-in (button and autofill) now ask for agreement before continuing. Previously, these paths skipped it.
  - When an in-app browser opens a social or enterprise SSO callback in a new WebView, the page now loads the sign-in experience of the application that started the sign-in. Previously, it could load the tenant's default settings.

## 1.25.0

### Minor Changes

- 32abb20: let users choose email and SMS 2-step verification instead of enrolling everyone with an email or phone

  A new sign-in experience setting, `mfa.verificationCodeEnrollment`, decides who counts as enrolled in the email and SMS verification code MFA factors. `Implicit` keeps the current behavior: every user with a primary email or phone is enrolled. In `Explicit` mode, email or phone counts only for users who enrolled it, so enabling these factors no longer turns on MFA for every user, and new users see the full factor list when they set up 2-step verification. Existing tenants stay in `Implicit` mode until they switch in Console > Multi-factor auth; new tenants start in `Explicit` mode.

  - Binding an email or phone as an MFA factor now stores an `EmailVerificationCode` or `PhoneVerificationCode` record in both modes. During sign-in onboarding, users can enroll the email or phone already on their account by verifying a code sent to it.
  - Users can add and remove email and SMS MFA in Account Center through the Account API. Admins can add and remove these factors through the Management API, and view and remove them in the Console.
  - The Account and Management API MFA verification lists and the custom JWT `user.mfaVerificationFactors` include the new types for users who have a record.

- 108dc00: support Friendly Captcha as a CAPTCHA provider

  [Friendly Captcha](https://friendlycaptcha.com) v2 is a privacy-first, GDPR-compliant CAPTCHA service based on proof-of-work without visual puzzles.

  To use it, create a v2 application and API key in the Friendly Captcha dashboard, then go to Console > Security > CAPTCHA and add Friendly Captcha with its site key and API key. The same configuration is available through the `PUT /api/captcha-provider` Management API with `type: "FriendlyCaptcha"`.

  Customers on Friendly Captcha's Advanced or Enterprise plan can set the API endpoint to EU (`apiEndpoint: "eu"`) so that both the sign-in widget and token verification use Friendly Captcha's dedicated EU endpoint.

- 72cc06b: add the pre-register action to allow or deny a registration before the user is created

  The new `action.preRegister` action runs a script right before Logto creates a user through the Experience API, covering verification code, username and password, first social or enterprise SSO sign-up, and one-time token registrations. The script receives the interaction's verification types, the final user profile, the application ID, and the request IP and user agent, but never the password. Returning `{ action: 'deny', message? }` stops the registration with `action.registration_denied` (422), and the Experience app shows the optional message to the end user. A script error or timeout fails the registration under the default `block` error policy and lets it continue under `allow`.

  Configure it from the Actions page in Console or with the `/api/configs/actions/action.preRegister` Management API.

### Patch Changes

- faf9161: fix a sign-in page load failure in older browsers caused by unsupported syntax in CAPTCHA loaders
- e76847b: label icon-only buttons in the sign-in experience and Account Center for screen readers, and let Space activate the country code selector

  Screen readers now announce the clear buttons on identifier and password fields as "Clear", and the close buttons on dialogs and the sign-in experience navigation bar as "Close". The navigation bar's back button is announced as "Back" on mobile, where its text is hidden. The arrow button of select fields is announced by the field label along with whether its options are expanded. The country code selector and its options now respond to Space as well as Enter.

- fba39b9: make the password visibility toggle and input labels accessible

  The show/hide password button now works with Enter and Space as well as a pointer, is announced as "Show password", and reports its state with `aria-pressed`. Text inputs are now labelled by their visible label, so screen readers announce "Email" or "Password" instead of an unnamed field.

## 1.24.0

### Minor Changes

- 48b7f01: return an `access_denied` OAuth error when a user cancels consent or a direct sign-in fails

  Cancelling the built-in consent page now finishes the interaction with `access_denied` and sends the user back to the client application with the original `state` and `iss`, instead of redirecting to the client without the OAuth context. A failed direct sign-in returns to the client the same way instead of falling back to the hosted sign-in page.

  Custom experiences can finish the current interaction with the same error through the new `POST /api/experience/abort` endpoint, optionally with a `reason` that becomes `error_description`. `GET /api/experience/interaction/direct-sign-in` returns the `direct_sign_in` value of the current authorization request, so a custom experience can tell a direct sign-in apart from a hosted one before the interaction is initialized.

- 22967f6: add the `confirm_redirect_policy` sign-in parameter to show a "Continue" page before returning to the app

  On iOS, `ASWebAuthenticationSession` closes as soon as it sees the app callback URL, so the system "Save Password" prompt is dismissed right after the user signs in with a password. Pass `confirm_redirect_policy=password` in the authorization request to show a "Return to the app" page after the user entered a password in the sign-in experience (password sign-in, password registration, setting a password, or a step-up password verification). The page returns to the app only when the user selects "Continue".

  Omit the parameter to keep redirecting back to the app right away. Third-party applications ignore it, because they usually show a consent page that already holds the session open.

- 4c2822c: support GeeTest as a CAPTCHA provider

  [GeeTest](https://www.geetest.com) CAPTCHA v4 adds an adaptive CAPTCHA service with localized challenges, which suits sign-in experiences targeting mainland China where Google reCAPTCHA is often unreachable.

  To use it, create a CAPTCHA v4 event in the GeeTest dashboard, then go to Console > Security > CAPTCHA and add GeeTest with its CAPTCHA ID and CAPTCHA key. The same configuration is available through the `PUT /api/captcha-provider` Management API with `type: "Geetest"`.

  While GeeTest is the CAPTCHA provider, the sign-in page's Content Security Policy allows GeeTest's SDK, API, and static hosts, which the widget loads the challenge from.

- d65a8dc: support OIDC step-up authentication for Account Center and developer applications

  Clients can request `acr_values` and `max_age` and receive `acr`, `amr`, and `auth_time` in ID tokens, access tokens, and introspection responses. The built-in Account Center now authorizes sensitive Account API operations with a fresh first-party `urn:logto:acr:1fa` access token instead of a separate verification record, and the legacy permission-verification runtime is removed.

### Patch Changes

- f0217e4: fix the blank sign-in page on iOS and Safari versions earlier than 16.4

  The sign-in experience is now compiled for iOS 15 and Safari 15 and later, so older Apple devices no longer fail to parse the page bundle.

## 1.23.0

### Minor Changes

- 655317e: support Cap as a self-hosted CAPTCHA provider

  [Cap](https://capjs.js.org) is an open-source, self-hosted proof-of-work CAPTCHA. It needs no third-party service, so bot protection keeps working in regions where Cloudflare Turnstile and Google reCAPTCHA are unreachable or unreliable.

  To use it, deploy a publicly reachable [Cap Standalone](https://capjs.js.org/guide/standalone/) instance, create a site key, then go to Console > Security > CAPTCHA and add Cap with the instance endpoint, site key, and secret key. The same configuration is available through the `PUT /api/captcha-provider` Management API with `type: "Cap"`.

  While Cap is the CAPTCHA provider, the sign-in page's Content Security Policy allows the Cap instance and dynamic JavaScript evaluation, which Cap's bot-detection (instrumentation) challenge requires.

- c5bd438: add MFA trusted devices with configurable policies and device management

  Configure tenant-wide trusted-device policies and organization-level restrictions. After completing MFA, users can choose whether to trust their device on a dedicated page at the end of sign-in or sign-up, then skip repeated MFA on that browser. Manage trusted devices through Console, Account Center, the Management API, and the Account API, and subscribe to device lifecycle webhooks.

- 0429b3a: support the `theme` authentication parameter to control the sign-in experience theme

  Pass `theme=light` or `theme=dark` as an extra authentication parameter to render the sign-in experience in that theme instead of following the end-user's OS setting, so applications with their own light / dark toggle can keep Logto in sync. The override lasts for the whole authentication flow, including page reloads, social / SSO callbacks, and the consent page. It is ignored when dark mode is disabled in the sign-in experience settings, and unsupported values are ignored.

### Patch Changes

- e11805c: opt the sign-in experience out of browser auto-translation

  Browser auto-translation replaces the text nodes React created (`<font><font>…</font></font>`). React's DOM bookkeeping no longer matches the document, so the next update throws `NotFoundError: Failed to execute 'removeChild' on 'Node'`; the experience app has no error boundary, so the whole tree unmounts and the user is left on a blank page in the middle of signing in or signing up — a reload is the only way out.

  The experience is already localized per tenant (custom phrases plus language detection), so the page now ships `translate="no"` and `<meta name="google" content="notranslate">`, which is what Chrome, Edge and Safari read before offering or applying a translation.

- 8ee61e3: only offer to link a social account to an existing identifier when that identifier can sign in with a verification code

  When a required secondary identifier (such as a phone number) was already used by another account during social sign-up, the "link and continue" modal was shown even if verification code sign-in was disabled for that identifier. Linking then failed with `user.sign_in_method_not_enabled` and left the user stuck. The user is now asked to use another identifier instead.

## 1.22.0

### Minor Changes

- b64d46d495: unify social callback URI between Sign-in Experience and Account Center
- 8b2aaab9b0: add dynamic app support (OAuth Client ID Metadata Documents)

  The dynamic app lets compatible public clients, such as MCP clients, connect to your tenant without registering an application. Following the OAuth Client ID Metadata Documents (CIMD) draft, such a client presents a public HTTPS URL as its `client_id`, and Logto fetches the client metadata from that URL.

  Enable it from the dynamic app card in the third-party app section on the create application page in Console. The switch is tenant-level and off by default, and requires the OIDC provider SSRF protection to be active. Control what dynamic app clients can request with the permission settings on the dynamic app page.

### Patch Changes

- 317fa41400: allow users to complete CAPTCHA when switching from passkey to verification code sign-in
- 7978c638a9: let browsers suggest a strong password when setting a new password

  The sign-in experience keeps a hidden copy of the identifier next to the new password field so password managers can save the credential under the right account. That field carried no `autocomplete` hint and was hidden with the HTML `hidden` attribute, which browsers skip when they look for the username context of a password field. As a result, Safari on iOS and macOS never offered to generate a strong password on the "Set password" step. The field is now marked as the username and hidden visually instead, and it carries the identifier the user actually entered in the current flow, including when resetting a password.

- e6ed7d8be9: remove the unused Experience Springboard route to prevent untrusted redirects
- c62e043982: validate the URL scheme of the social sign-in redirect target and native callback link

  The social landing page now requires `redirect_to` to be an `http(s)` URL, and accepts a native
  callback link only when it is a custom app scheme. The callback page re-checks the stored link
  before handing control back to the native app, and falls back to the web flow otherwise.

## 1.21.0

### Minor Changes

- bfbe9c40b: support password reset flows that verify one-time-token magic links from the reset password landing page

### Patch Changes

- b4ef434b3b: return users to the Logto sign-in page after blocked social or SSO registration

  When a social or SSO registration flow rejects the email by email access rules, acknowledging the error now returns the user to the Logto sign-in page instead of navigating back to the external identity provider

## 1.20.0

### Minor Changes

- d41082bd7d: add app-level access control for applications

  Add a new application access control feature that allows administrators to restrict user access to applications. When enabled, users who do not have permission to access an application will see an access denied error message when they attempt to sign in or access the application. This feature can be configured in the Console Security settings.

  Supported custom control rules include:

  - User IDs
  - User roles
  - Organizations
  - Organization roles

  Refer to the documentation for more details: https://docs.logto.io/integrate-logto/app-level-access-control

- c2016a044c: add a configurable per-tenant password expiration policy

  Operators can enable password expiration from Console → Security → Password policy and set the number of days a password stays valid. When a password reaches the end of its valid period — or is manually expired for a specific user — the end user is forced through the forgot-password flow on their next password sign-in before they can continue. Users signing in via SSO or passkey are not affected.

  - **Console**: a new "Password expiration" card with an enable toggle and a valid-period (days) input, an inline reminder when sign-up requires no contact identifier to guarantee password recovery, and a per-user "Expire password" action on the user details page.
  - **Core / API**: the policy is stored on the sign-in experience (`passwordExpiration`) and enforced after password verification. `PATCH /api/users/:userId/password/expiration` lets admins manually expire a user's password, and deleting the last forgot-password connector is rejected while the policy is enabled.
  - **Experience**: an expired password prompts the user to reset it via the configured recovery method before sign-in completes.

  Legacy users without a recorded password-change date are anchored to the timestamp the policy was enabled, so they get a full valid period instead of being expired immediately.

- 67b99bba85: apply the tenant username policy in sign-in experience and account center username forms

  Usernames entered during sign-up, profile fulfillment, and account center editing are validated against the tenant username policy with localized inline errors. The dedicated username pages (continue flow and account center) state the policy requirements in their page description, and the sign-up identifier form surfaces the full requirements sentence when an entered username violates the policy.

### Patch Changes

- 72820ac41e: prevent theme flash in sign-in experience and account center

  Sign-in experience and account center now apply tenant theme, platform, and brand color before the app hydrates, reducing flashes of the wrong theme during initial page load.

## 1.19.2

### Patch Changes

- 346816a350: fix: require terms agreement when the sign-in flow turns into a registration

  When the agreement policy is `ManualRegistrationOnly` ("Require checkbox agreement on registration only"), signing in with an unregistered email or phone and then confirming "create a new account" used to create the account without ever asking the user to agree to the terms. The terms agreement is now prompted before the account is created on this path, matching the dedicated registration form and the social/SSO registration flows.

## 1.19.1

### Patch Changes

- cc9857d073: fix: add localStorage fallback for social/SSO redirect state in in-app browsers

  Some in-app browsers (e.g., Instagram, Facebook, LINE) open OAuth IdP pages in a new WebView, causing sessionStorage to be lost when redirecting back. This change adds a localStorage-based fallback mechanism:

  - Before redirecting to the IdP, continue storing state in sessionStorage and also store a fallback redirect context bundle (state, verificationId, connectorId) in localStorage
  - On callback, if sessionStorage state is missing, attempt to restore from localStorage
  - localStorage entries are consumed on read and auto-swept after 10 minutes
  - If both storages are empty, show an error toast to the user

## 1.19.0

### Minor Changes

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

- a023a97c7c: add a new MFA onboarding page for users to explicitly enable optional MFA

  For users who are not required to set up MFA, we added a new page after credential verification in the sign-in flow to explicitly ask whether they want to enable optional MFA for better account security.

  This is especially important when the passkey sign-in feature is available, since passkeys can be used for both sign-in and MFA verification, and users who set up a passkey for sign-in might not want to enable it as an MFA factor at the same time.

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

## 1.18.2

### Patch Changes

- 3c47f4f947: fix broken social link flow when username and email are both enabled as required sign-up identifiers and social IdP returns no verified email.

  Repro:

  - enable username+email as required sign-up identifiers;
  - enable “require users to provide missing sign-up identifiers for social sign-in”;
  - sign in with a new social identity lacking verified email;
  - create new account, fulfill required username, then fulfill required email with an address already registered.

  Expected: show a link-and-sign-in modal and link the new social identity to the existing email account when the user clicks the `Link` button.

  Actual: the `link_social` state is lost. Users are prompted with a simple email-exists confirmation modal instead. Clicking the `Sign In` button performs a normal sign-in flow without linking the social identity.

  Root cause: `link_social` query parameter wasn’t propagated after username fulfillment, so the email verification step lost linking context.

  Fix: generate and append `link_social` during username fulfillment so it carries through to email verification and preserves the linking flow.

## 1.18.1

### Patch Changes

- fce241ad25: prevent repeated auto sign-in requests on direct sign-in page

  In certain scenarios, the direct sign-in page may trigger repeated auto sign-in attempts due to re-renders, resulting in unexpected behavior.

  For example, an extra social authentication request can be triggered when a user clicks the Terms of Service link on a social direct sign-in page with manual Terms of Service enforcement enabled. This can cause social authentication to fail.

  This update ensures that the auto sign-in logic runs only once when the component mounts, preventing multiple redirects and improving the overall user experience.

- a4093a4aed: fix enterprise sso account not exist error code

  Fixes the enterprise SSO account not exist error code to use a specific one instead of the generic social account one.

## 1.18.0

### Minor Changes

- 116dcf5e7d: support reCaptcha domain customization

  You can now customize the domain for reCaptcha, for example, using reCaptcha with `recaptcha.net` domain.

- 116dcf5e7d: support reCAPTCHA Enterprise checkbox mode

  You can now choose between two verification modes for reCAPTCHA Enterprise:

  - **Invisible**: Score-based verification that runs automatically in the background (default)
  - **Checkbox**: Displays the "I'm not a robot" widget for user interaction

  Note: The verification mode must match your reCAPTCHA key type configured in Google Cloud Console.

## 1.17.0

### Minor Changes

- 08f887c448: support cross-app authentication callbacks within the same browser session

  When multiple applications are initiating authentication requests within the same browser session,
  authentication callbacks may interfere with each other due to the shared `_interaction` cookie.

  To resolve this, we now change the cookie from a plain UID string to a structured mapping object
  `{ [app_id]: interaction_uid }`, and maintain the `app_id` in either the URL search parameters or HTTP
  headers for all authentication-related requests and redirects. This ensures that each application can
  correctly identify its own authentication context without interference from others.

  The fallback mechanism is also implemented to ensure backward compatibility.

## 1.16.1

### Patch Changes

- 3ed4d0a91e: fix an issue that prevents Logto Experience from working in Android 11 and some older browser versions

  The issue is introduced in version 1.32.0 by the usage of the `||=` operator, which is not supported in some older browsers (#7857).

- 568db900bb: fix the country code dropdown menu position on desktop.

  - fix initial position calculation by waiting for the parent input field element to be well rendered
  - add a max dropdown menu top position to prevent it from going off the screen on a small screen

## 1.16.0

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

### Patch Changes

- 147f257503: fix a bug that prevents terms agreement dialog from working properly when using magic link authentication

## 1.15.0

### Minor Changes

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

## 1.14.0

### Minor Changes

- 35bbc4399: add phone number validation and parsing to ensure the correct format when updating an existing user’s primary phone number or creating a new user with a phone number

### Patch Changes

- c1dfbfdd2: add CAPTCHA box to identifier sign in form

## 1.13.0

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

## 1.12.0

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

## 1.11.2

### Patch Changes

- 28643c1f1: fix the email/phone identifier conflict handling logic during user registration.

  When a user attempts to register with an email/phone that already exists:

  ### Previous Behavior

  "Sign in instead" modal will be shown when:

  - The email/phone identifier has been verified through a verification code validation
  - Identifier type (email/phone) was enabled in sign-in methods

  This caused an issue when:

  - Only password authentication method was enabled in the sign-in method settings.
  - When users clicked "Sign in instead" action button, the API call will throw an sign-in method not enabled error. Which is confusing for the user.

  Expected behavior: Show the "Email/phone already exists" error modal directly. If only password authentication is enabled. User should not be able to sign in with email/phone directly.

  ### Fixed Behavior

  Shows the "Sign in instead" modal if:

  - The email/phone identifier type is enabled in the sign-in method settings and the verification code is enabled for the identifier.

  Otherwise, shows the "Email/phone already exists" error modal directly.

- bd18da4cf: properly filter WeChat connectors by platform (Web | Native) in SSR sign-in experience settings

  Previously, platform-based social connector filtering was applied during the sign-in experience settings fetch process but not in the SSR sign-in experience data. As a result, platform-specific connectors were not correctly filtered when rendering the page using SSR data.

  This update ensures that the same filtering logic is applied to SSR sign-in experience data, resolving the issue.

  Affected connectors: WeChat Web and WeChat Native.

- e11e57de8: bump dependencies for security update

## 1.11.1

### Patch Changes

- d2468683c: remove the image element's `cross-origin="anonymous"` attribute.

  Some public image resources may not have the proper cross-origin headers configured, those images may fail to load when the `cross-origin="anonymous"` attribute is present.
  Since those image elements are only used for display purposes, Logto does not need to access the image data, so the `cross-origin="anonymous"` attribute is not necessary.
  To make the image elements more compatible with public image resources, remove the `cross-origin="anonymous"` attribute from the image elements.

## 1.11.0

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

## 1.10.0

### Minor Changes

- 640425414: display support email and website info on experience error pages.

  Added support email and website info to the error pages of the experience app. E.g. when a user tries to access a page that doesn't exist, or when the social session is not found in a social callback page. This will help users to contact support easily when they encounter an error.

  You may configure the support email and website info in the sign-in experience settings page in the Logto console or through the management API.

## 1.9.0

### Minor Changes

- baa8577c4: migrate experience app using Experience API.

  Migrate experience app API requests from legacy [Interaction API](https://openapi.logto.io/group/endpoint-interaction) to the new [Experience API](https://openapi.logto.io/group/endpoint-experience), except the following endpoints:

  - `GET /api/interaction/consent`
  - `POST /api/interaction/consent`

  Those endpoints are used in the third-party application's consent page only. Remain unchanged.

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

- 262661677: allow link new social identity to an existing user account when registration is disabled.

  ### Previous behavior

  Sign-in with a social identity that does not have an existing user account will throw an `identity_not_exist` error. When the registration is disabled, the error message will be shown, the user will not be able to create a new account or link the social identity to an existing account via verified email or phone number.

  ### Expected behavior

  When the registration is disabled, if a related user account is found, the user should be able to link the social identity to an existing account via a verified email or phone number.

  ### Updates

  When the registration is disabled:

  - Show `identity_not_exist` error message if no related user account is found.
  - Automatically link the social identity to the existing account if a related user account is found and social automatic account linking is enabled.
  - Redirect the user to the social link account page if a related user account is found and social automatic account linking is disabled.
  - Hide the register button on the social link account page if the registration is disabled.

  When the registration is enabled:

  - Automatically register a new account with the social identity if no related user account is found.
  - Automatically link the social identity to the existing account if a related user account is found and social automatic account linking is enabled.
  - Redirect the user to the social link account page if a related user account is found and social automatic account linking is disabled.
  - Show the register new account button on the social link account page.

### Patch Changes

- 3b9714b99: set `lang` attribute for `<html>`
- ab90f43db: fix(experience): prevent errors from applying unsupported cached identifier types

  Previously, cached identifier input values were applied to all pages without type checking, potentially causing errors. Now, the type is verified before application to ensure compatibility with each page's supported types.

- fae8725a4: improve RTL language support

## 1.8.0

### Minor Changes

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

- d203c8d2f: support experience data server-side rendering

  Logto now injects the sign-in experience settings and phrases into the `index.html` file for better first-screen performance. The experience app will still fetch the settings and phrases from the server if:

  - The server didn't inject the settings and phrases.
  - The parameters in the URL are different from server-rendered data.

- 3bf756f2b: use Vite for transpilation and bundling

  Removed ParcelJS and replaced with Vite. No breaking changes should be expected, but use a minor version bump to catch your attention.

  > [!Important]
  > The browserlist configuration for `@logto/experience` and been synced with what is stated in README.md.

- 62f5e5e0c: support dark favicon

  The favicon for the dark theme now can be set in the sign-in experience branding settings.

## 1.7.0

### Minor Changes

- 061a30a87: support agree to terms polices for Logto’s sign-in experiences

  - Automatic: Users automatically agree to terms by continuing to use the service
  - ManualRegistrationOnly: Users must agree to terms by checking a box during registration, and don't need to agree when signing in
  - Manual: Users must agree to terms by checking a box during registration or signing in

- 50c35a214: support Google One Tap

  - Conditionally load Google One Tap script if it's enabled in the config.
  - Support callback from Google One Tap.

### Patch Changes

- 136320584: allow skipping manual account linking during sign-in

  You can find this configuration in Console -> Sign-in experience -> Sign-up and sign-in -> Social sign-in -> Automatic account linking.

  When switched on, if a user signs in with a social identity that is new to the system, and there is exactly one existing account with the same identifier (e.g., email), Logto will automatically link the account with the social identity instead of prompting the user for account linking.

## 1.6.2

### Patch Changes

- cb1a38c40: show global loading icon on page relocate

  This is to address the issue where the user is redirected back to the client after a successful login, but the page is not yet fully loaded. This will show a global loading icon to indicate that the page is still loading. Preventing the user from interacting with the current sign-in page and avoid page idling confusion.

## 1.6.1

### Patch Changes

- b80934ac5: fix native social sign-in callback

  In a native environment, the social sign-in callback that posts to the native container (e.g. WKWebView in iOS) was wrong.

  This was introduced by a refactor in #5536: It updated the callback path from `/sign-in/social/:connectorId` to `/callback/social/:connectorId`. However, the function to post the message to the native container was not updated accordingly.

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

## 1.6.0

### Minor Changes

- 7756f50f8: support direct sign-in for sso
- 2cbc591ff: support direct sign-in

  Instead of showing a screen for the user to choose between the sign-in methods, a specific sign-in method can be initiated directly by setting the `direct_sign_in` parameter in the OIDC authentication request.

  This parameter follows the format of `direct_sign_in=<method>:<target>`, where:

  - `<method>` is the sign-in method to trigger. Currently the only supported value is `social`.
  - `<target>` is the target value for the sign-in method. If the method is `social`, the value is the social connector's `target`.

  When a valid `direct_sign_in` parameter is set, the first screen will be skipped and the specified sign-in method will be triggered immediately upon entering the sign-in experience. If the parameter is invalid, the default behavior of showing the first screen will be used.

### Patch Changes

- 5a7204571: skip non-object messages in the native environment

  In the `WKWebView` of new iOS versions, some script will constantly post messages to the
  window object with increasing numbers as the message content ("1", "2", "3", ...).

  Ideally, we should check the source of the message with Logto-specific identifier in the
  `event.data`; however, this change will result a breaking change for the existing
  native SDK implementations. Add the `isObject` check to prevent the crazy messages while
  keeping the backward compatibility.

## 1.5.0

### Minor Changes

- 32df9acde: update user consent page to support the new third-party application feature

  - Only show the user consent page if current application is a third-party application, otherwise auto-consent the requested scopes.
  - Add the new fetching API to get the user consent context. Including the application detail, authenticated user info, all the requested scopes and user organizations info (if requested scopes include the organization scope).
  - Add the new user consent interaction API and authorize button. User have to manually authorize the requested scopes for the third-party application before continue the authentication flow.

- 31e60811d: use Node 20 LTS for engine requirement.

  Note: We mark it as minor because Logto is shipping with Docker image and it's not a breaking change for users.

### Patch Changes

- 9089dbf84: upgrade TypeScript to 5.3.3

## 1.4.0

### Minor Changes

- 9a7b19e49: Implement the new single sign-on (SSO) interaction flow

  - `/single-sign-on/email` - The SSO email form page for user to enter their email address.
  - `/single-sign-on/connectors` - The SSO connectors page for user to select the enabled SSO connector they want to use.
  - Implement the email identifier guard on all the sign-in and registration identifier forms. If the email address is enabled with SSO, redirect user to the SSO flow.

### Patch Changes

- 9421375d7: Bump libphonenumber-js to v1.10.51 to support China 19 started phone numbers. Thanks to @agileago

## 1.3.0

### Minor Changes

- 6727f629d: feature: introduce multi-factor authentication

  We're excited to announce that Logto now supports multi-factor authentication (MFA) for your sign-in experience. Navigate to the "Multi-factor auth" tab to configure how you want to secure your users' accounts.

  In this release, we introduce the following MFA methods:

  - Authenticator app OTP: users can add any authenticator app that supports the TOTP standard, such as Google Authenticator, Duo, etc.
  - WebAuthn (Passkey): users can use the standard WebAuthn protocol to register a hardware security key, such as biometric keys, Yubikey, etc.
  - Backup codes：users can generate a set of backup codes to use when they don't have access to other MFA methods.

  For a smooth transition, we also support to configure the MFA policy to require MFA for sign-in experience, or to allow users to opt-in to MFA.

## 1.2.1

### Patch Changes

- 6f5a0acad: fix a bug that prevents user from customizing i18n translations in Sign-in Experience config

## 1.2.0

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

### Patch Changes

- f8408fa77: rename the package `phrases-ui` to `phrases-experience`
- f6723d5e2: rename the package `ui` to `experience`

## 1.1.5

### Patch Changes

- c743cef42: Bug fix main flow preview mode should not allow user interaction.

  - Recover the missing preview classname from the preview mode body element

## 1.1.4

### Patch Changes

- 046a5771b: upgrade i18next series packages (#3733, #3743)

## 1.1.3

### Patch Changes

- 748878ce5: add React context and hook to app-insights, fix init issue for frontend projects

## 1.1.2

### Patch Changes

- 352807b16: support setting cloud role name for AppInsights in React

## 1.1.1

### Patch Changes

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

## 1.1.0

## 1.0.3

## 1.0.2

## 1.0.1

## 1.0.0

### Major Changes

- 1c9160112: ### Features

  - Enhanced user search params #2639
  - Web hooks

  ### Improvements

  - Refactored Interaction APIs and Audit logs

- 343b1090f: **💥 BREAKING CHANGE 💥** Move `/api/phrase` API to `/api/.well-known/phrases`

### Minor Changes

- 343b1090f: ### Simplify the terms of use and privacy policy manual agreement steps for the sign-in flow

  The Terms of Use and Privacy Policy manuel agreement are now removed from the sign-in flow.

  - The changes may take effect on all the existing sign-in flows, including password sign-in, social sign-in, and verification-code sign-in.
  - The agreement checkbox in sign-in pages is now replaced with links to the Terms of Use and Privacy Policy pages. Users can still read the agreements before signing in.
  - The manual agreement steps are still mandatory for the sign-up flow. Users must agree to the Terms of Use and Privacy Policy before signing up a new account. Including sign-up with new social identities. The agreement checkbox in sign-up pages remain still.

- f41fd3f05: Replace `passcode` naming convention in the interaction APIs and main flow ui with `verificationCode`.
- 343b1090f: ### Update the password policy

  Password policy description: Password requires a minimum of 8 characters and contains a mix of letters, numbers, and symbols.

  - min-length updates: Password requires a minimum of 8 characters
  - allowed characters updates: Password contains a mix of letters, numbers, and symbols
    - digits: 0-9
    - letters: a-z, A-Z
    - symbols: !"#$%&'()\*+,./:;<=>?@[\]^\_`{|}~-
  - At least two types of characters are required:
    - letters and digits
    - letters and symbols
    - digits and symbols

  > notice: The new password policy is applied to new users or new passwords only. Existing users are not affected by this change, users may still use their old password to sign-in.

- 343b1090f: ### Add dynamic favicon and html title

  - Add the favicon field in the sign-in-experience branding settings. Users would be able to upload their own favicon. Use local logto icon as a fallback

  - Set different html title for different pages.
    - sign-in
    - register
    - forgot-password
    - logto

- 343b1090f: Allow admin tenant admin to create tenants without limitation
- 343b1090f: ## Add iframe modal for mobile platform

  Implement a full screen iframe modal on the mobile platform. As for most of the webview containers, opening a new tab is not allowed. So we need to implement a full screen iframe modal to show the external link page on the mobile platform.

- 343b1090f: New feature: User account settings page

  - We have removed the previous settings page and moved it to the account settings page. You can access to the new settings menu by clicking the user avatar in the top right corner.
  - You can directly change the language or theme from the popover menu, and explore more account settings by clicking the "Profile" menu item.
  - You can update your avatar, name and username in the profile page, and also changing your password.
  - [Cloud] Cloud users can also link their email address and social accounts (Google and GitHub at first launch).

- c12717412: ## Smart Identifier Input designed to streamline your sign-in experience

  - Smart Contact Input
  - Smart Identifier Input
  - Intelligent Identifier Input Field

  Content:
  We have integrated the traditional input fields for username, phone number, and email into a single intelligent input box. This advanced input box automatically identifies the type of characters you’re entering, such as an @ sign or consecutive numbers, and provides relevant error feedback. By streamlining the sign-in process, users no longer need to waste time figuring out which button to click to switch their desired login method. This reduces the risk of errors and ensures a smoother sign-in experience.

- 343b1090f: Implement a country code selector dropdown component with search box. Users may able to quick search for a country code by typing in the search box.
- 343b1090f: remove the branding style config and make the logo URL config optional
- c12717412: **Customize CSS for Sign-in Experience**

  We have put a lot of effort into improving the user sign-in experience and have provided a brand color option for the UI. However, we know that fine-tuning UI requirements can be unpredictable. While Logto is still exploring the best options for customization, we want to provide a programmatic method to unblock your development.

  You can now use the Management API `PATCH /api/sign-in-exp` with body `{ "customCss": "arbitrary string" }` to set customized CSS for the sign-in experience. You should see the value of `customCss` attached after `<title>` of the page. If the style has a higher priority, it should be able to override.

  > **Note**
  >
  > Since Logto uses CSS Modules, you may see a hash value in the `class` property of DOM elements (e.g. a `<div>` with `vUugRG_container`). To override these, you can use the `$=` CSS selector to match elements that end with a specified value. In this case, it should be `div[class$=container]`.

- 343b1090f: Add custom CSS code editor so that users can apply advanced UI customization.
  - Users can check the real time preview of the CSS via SIE preview on the right side.
- 2168936b9: **Sign-in Experience v2**

  We are thrilled to announce the release of the newest version of the Sign-in Experience, which includes more ways to sign-in and sign-up, as well as a framework that is easier to understand and more flexible to configure in the Admin Console.

  When compared to Sign-in Experience v1, this version’s capability was expanded so that it could support a greater variety of flexible use cases. For example, now users can sign up with email verification code and sign in with email and password.

  We hope that this will be able to assist developers in delivering a successful sign-in flow, which will also be appreciated by the end users.

- 343b1090f: ### Add custom content sign-in-experience settings to allow insert custom static html content to the logto sign-in pages

  - feat: combine with the custom css, give the user the ability to further customize the sign-in pages

- fdb2bb48e: **Streamlining the social sign-up flow**

  - detect trusted email (or phone number) from the social account
    - email (or phone number) has been registered: automatically connecting the social identity to the existing user account with a single click
    - email (or phone number) not registered: automatically sync up the user profile with the social provided email (or phone) if and only if marked as a required user profile.

- f41fd3f05: Replace the `sms` naming convention using `phone` cross logto codebase. Including Sign-in Experience types, API paths, API payload and internal variable names.

### Patch Changes

- 51f527b0c: bug fixes

  - core: fix 500 error when enabling app admin access in console
  - ui: handle required profile errors on social binding flow

- 343b1090f: ## Implement a lite version of set password form.

  To simplify the effort when user set new password, we implement a lite version of set password form.

  The lite version of set password form only contains only one field password. It will be used if and only if the forgot-password feature is enabled (password can be reset either by email and phone).

  If you do not have any email or sms service enabled, we still use the old version of set password form which contains two fields: password and confirm password.

- 38970fb88: Fix a Sign-in experience bug that may block some users to sign in.
- 02cc9abd8: Fix a bug to show forgot password when only SMS connector is configured
- 343b1090f: - Add Power By Logto Signature to the main-flow pages

## 1.0.0-rc.3

## 1.0.0-rc.2

### Minor Changes

- c12717412: ## Smart Identifier Input designed to streamline your sign-in experience

  - Smart Contact Input
  - Smart Identifier Input
  - Intelligent Identifier Input Field

  Content:
  We have integrated the traditional input fields for username, phone number, and email into a single intelligent input box. This advanced input box automatically identifies the type of characters you’re entering, such as an @ sign or consecutive numbers, and provides relevant error feedback. By streamlining the sign-in process, users no longer need to waste time figuring out which button to click to switch their desired login method. This reduces the risk of errors and ensures a smoother sign-in experience.

- c12717412: **Customize CSS for Sign-in Experience**

  We have put a lot of effort into improving the user sign-in experience and have provided a brand color option for the UI. However, we know that fine-tuning UI requirements can be unpredictable. While Logto is still exploring the best options for customization, we want to provide a programmatic method to unblock your development.

  You can now use the Management API `PATCH /api/sign-in-exp` with body `{ "customCss": "arbitrary string" }` to set customized CSS for the sign-in experience. You should see the value of `customCss` attached after `<title>` of the page. If the style has a higher priority, it should be able to override.

  > **Note**
  >
  > Since Logto uses CSS Modules, you may see a hash value in the `class` property of DOM elements (e.g. a `<div>` with `vUugRG_container`). To override these, you can use the `$=` CSS selector to match elements that end with a specified value. In this case, it should be `div[class$=container]`.

## 1.0.0-rc.1

### Patch Changes

- 51f527b0: bug fixes

  - core: fix 500 error when enabling app admin access in console
  - ui: handle required profile errors on social binding flow

## 1.0.0-rc.0

### Minor Changes

- f41fd3f0: Replace `passcode` naming convention in the interaction APIs and main flow ui with `verificationCode`.
- fdb2bb48: **Streamlining the social sign-up flow**

  - detect trusted email (or phone number) from the social account
    - email (or phone number) has been registered: automatically connecting the social identity to the existing user account with a single click
    - email (or phone number) not registered: automatically sync up the user profile with the social provided email (or phone) if and only if marked as a required user profile.

- f41fd3f0: Replace the `sms` naming convention using `phone` cross logto codebase. Including Sign-in Experience types, API paths, API payload and internal variable names.

## 1.0.0-beta.19

## 1.0.0-beta.18

### Major Changes

- 1c916011: ### Features

  - Enhanced user search params #2639
  - Web hooks

  ### Improvements

  - Refactored Interaction APIs and Audit logs

## 1.0.0-beta.17

### Patch Changes

- 02cc9abd: Fix a bug to show forgot password when only SMS connector is configured

## 1.0.0-beta.16

### Patch Changes

- 38970fb8: Fix a Sign-in experience bug that may block some users to sign in.

## 1.0.0-beta.15

## 1.0.0-beta.14

## 1.0.0-beta.13

### Minor Changes

- 2168936b: **Sign-in Experience v2**

  We are thrilled to announce the release of the newest version of the Sign-in Experience, which includes more ways to sign-in and sign-up, as well as a framework that is easier to understand and more flexible to configure in the Admin Console.

  When compared to Sign-in Experience v1, this version’s capability was expanded so that it could support a greater variety of flexible use cases. For example, now users can sign up with email verification code and sign in with email and password.

  We hope that this will be able to assist developers in delivering a successful sign-in flow, which will also be appreciated by the end users.

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.0.0-beta.12](https://github.com/logto-io/logto/compare/v1.0.0-beta.11...v1.0.0-beta.12) (2022-10-19)

**Note:** Version bump only for package @logto/ui

## [1.0.0-beta.11](https://github.com/logto-io/logto/compare/v1.0.0-beta.10...v1.0.0-beta.11) (2022-10-19)

### Features

- **ui:** add a11y support ([#2076](https://github.com/logto-io/logto/issues/2076)) ([2249d71](https://github.com/logto-io/logto/commit/2249d717a8928597d00c383c268d6fdc506ac437))
- **ui:** add reset password error handling flow ([#2079](https://github.com/logto-io/logto/issues/2079)) ([afa2ac4](https://github.com/logto-io/logto/commit/afa2ac47ee461e3526f61594e456d484fd3166af))
- **ui:** global confirm modal ([#2018](https://github.com/logto-io/logto/issues/2018)) ([f1ca49c](https://github.com/logto-io/logto/commit/f1ca49c89253daef8b47ec88e30f69df818374d1))

### Bug Fixes

- **console:** remove connector id and prevent text overflow ([#2072](https://github.com/logto-io/logto/issues/2072)) ([05b5025](https://github.com/logto-io/logto/commit/05b50250a387635649614aaeeec9757e7034a19d))
- **ui:** fix ut ([9ea6a8c](https://github.com/logto-io/logto/commit/9ea6a8c8e94e116d8efbbff63b39738162cbaec1))
- **ui:** revert color token changes in ui as it uses different design system ([489e2b3](https://github.com/logto-io/logto/commit/489e2b3a1129fbbf824955e4697c1d64ff294d95))

## [1.0.0-beta.10](https://github.com/logto-io/logto/compare/v1.0.0-beta.9...v1.0.0-beta.10) (2022-09-28)

### Features

- **ui:** add forget password flow ([#1952](https://github.com/logto-io/logto/issues/1952)) ([ba787b4](https://github.com/logto-io/logto/commit/ba787b434ba4dd43064c56115eabfdba9912f98a))
- **ui:** add forget password page ([#1943](https://github.com/logto-io/logto/issues/1943)) ([39d80d9](https://github.com/logto-io/logto/commit/39d80d991235c93346c26977541d3c7040379a13))
- **ui:** add passwordless switch ([#1976](https://github.com/logto-io/logto/issues/1976)) ([ddb0e47](https://github.com/logto-io/logto/commit/ddb0e47950b3bd7f92af2a8a5e14b201e0a10ed7))
- **ui:** add reset password form ([#1964](https://github.com/logto-io/logto/issues/1964)) ([f97ec56](https://github.com/logto-io/logto/commit/f97ec56fbf169538cff5f8f23ed8bb67e9483b27))
- **ui:** add reset password page ([#1961](https://github.com/logto-io/logto/issues/1961)) ([ff81b0f](https://github.com/logto-io/logto/commit/ff81b0f83e86dd3686341d3612f3f5e8f075cba6))

### Bug Fixes

- bump react sdk and essentials toolkit to support CJK characters in idToken ([2f92b43](https://github.com/logto-io/logto/commit/2f92b438644bd330fa4b8cd3698d9129ecbae282))
- **ui:** align mobile input outline ([#1991](https://github.com/logto-io/logto/issues/1991)) ([c9ba198](https://github.com/logto-io/logto/commit/c9ba198b59ae52d3c5b4520a98864519d7a756f7))

## [1.0.0-beta.9](https://github.com/logto-io/logto/compare/v1.0.0-beta.8...v1.0.0-beta.9) (2022-09-07)

### Features

- add Portuguese translation ([f268ecb](https://github.com/logto-io/logto/commit/f268ecb1a8d57d1e33225bec8852f3bc377dd478))

### Bug Fixes

- **console,ui:** fix locale guard issue in settings page ([e200578](https://github.com/logto-io/logto/commit/e2005780a39fa7b5f5c5e406f37805913b684c18))

## [1.0.0-beta.8](https://github.com/logto-io/logto/compare/v1.0.0-beta.6...v1.0.0-beta.8) (2022-09-01)

**Note:** Version bump only for package @logto/ui

## [1.0.0-beta.6](https://github.com/logto-io/logto/compare/v1.0.0-beta.5...v1.0.0-beta.6) (2022-08-30)

**Note:** Version bump only for package @logto/ui

## [1.0.0-beta.5](https://github.com/logto-io/logto/compare/v1.0.0-beta.4...v1.0.0-beta.5) (2022-08-19)

**Note:** Version bump only for package @logto/ui

## [1.0.0-beta.4](https://github.com/logto-io/logto/compare/v1.0.0-beta.3...v1.0.0-beta.4) (2022-08-11)

### Bug Fixes

- build and types ([8b51543](https://github.com/logto-io/logto/commit/8b515435cdb0644d0ca19e2c26ba3e744355bb0b))
- **ui,console,demo-app:** update react render method ([#1750](https://github.com/logto-io/logto/issues/1750)) ([4b972f2](https://github.com/logto-io/logto/commit/4b972f2e23e2d4609d9955c4d1d42972f368f5b9))
- **ui:** add sandbox props to iframe ([#1757](https://github.com/logto-io/logto/issues/1757)) ([62d2afe](https://github.com/logto-io/logto/commit/62d2afe9579334547b7ff5b803299b89933a5bd8))
- **ui:** connector name should fallback to en ([#1718](https://github.com/logto-io/logto/issues/1718)) ([3af5b1b](https://github.com/logto-io/logto/commit/3af5b1b4250d6de6883b4c8a8b9f7cf4f9b12dab))
- **ui:** extract ReactModal elementApp and fix act warning in ut ([#1756](https://github.com/logto-io/logto/issues/1756)) ([0270bf1](https://github.com/logto-io/logto/commit/0270bf1be3a51d9b9f8ed84a0327c58ed8a1bd4d))
- **ui:** fix ui test ([e4629f2](https://github.com/logto-io/logto/commit/e4629f2a5fd26a1d8eaefd04042eaeb5563ec30c))

## [1.0.0-beta.3](https://github.com/logto-io/logto/compare/v1.0.0-beta.2...v1.0.0-beta.3) (2022-08-01)

### Features

- **phrases:** tr language ([#1707](https://github.com/logto-io/logto/issues/1707)) ([411a8c2](https://github.com/logto-io/logto/commit/411a8c2fa2bfb16c4fef5f0a55c3c1dc5ead1124))

## [1.0.0-beta.2](https://github.com/logto-io/logto/compare/v1.0.0-beta.1...v1.0.0-beta.2) (2022-07-25)

### Bug Fixes

- **ui:** fix some firefox standout bug ([#1615](https://github.com/logto-io/logto/issues/1615)) ([4ce6bd8](https://github.com/logto-io/logto/commit/4ce6bd8cf5c5953d9f62878ab2ea6ede74f6ca48))
- **ui:** protect window.location xss ([#1639](https://github.com/logto-io/logto/issues/1639)) ([34b465c](https://github.com/logto-io/logto/commit/34b465c7d83999e2215ef83555b64e38778b8b49))
- **ui:** should clear prev passcode input when click on backspace ([#1660](https://github.com/logto-io/logto/issues/1660)) ([7dfbc30](https://github.com/logto-io/logto/commit/7dfbc300b09cc3dac2a06176bf2cbc9f338d857e))

## [1.0.0-beta.1](https://github.com/logto-io/logto/compare/v1.0.0-beta.0...v1.0.0-beta.1) (2022-07-19)

### Features

- **ui:** add submit input to all the sign-in & register forms ([#1587](https://github.com/logto-io/logto/issues/1587)) ([0c0c83c](https://github.com/logto-io/logto/commit/0c0c83cc8f78f611f5a8527ecedd6ce21d1dad80))

### Bug Fixes

- **ui:** fix no-restrict-syntax in ui ([#1559](https://github.com/logto-io/logto/issues/1559)) ([816ce9f](https://github.com/logto-io/logto/commit/816ce9f903fc939b676165c5ad7e17c72f4c1c86))
- **ui:** format phone number with country calling code ([#1551](https://github.com/logto-io/logto/issues/1551)) ([c6384be](https://github.com/logto-io/logto/commit/c6384bed84340909aaa41f10abaea26b5195e6a5))

## [1.0.0-beta.0](https://github.com/logto-io/logto/compare/v1.0.0-alpha.4...v1.0.0-beta.0) (2022-07-14)

### Bug Fixes

- **ui,core:** fix i18n issue ([#1548](https://github.com/logto-io/logto/issues/1548)) ([6b58d8a](https://github.com/logto-io/logto/commit/6b58d8a1610b1b75155d873e8898786d2b723ec6))
- **ui:** fix multiple libphonmenumber packed bug ([#1544](https://github.com/logto-io/logto/issues/1544)) ([e06f8d0](https://github.com/logto-io/logto/commit/e06f8d027eaea3ab89b4fd301be46af3508b61b5))

## [1.0.0-alpha.4](https://github.com/logto-io/logto/compare/v1.0.0-alpha.3...v1.0.0-alpha.4) (2022-07-08)

### Bug Fixes

- **ui:** add form submit event ([#1489](https://github.com/logto-io/logto/issues/1489)) ([f52fa58](https://github.com/logto-io/logto/commit/f52fa5891d70bf9a50c76eb3efa35f6031dc88cb))

## [1.0.0-alpha.3](https://github.com/logto-io/logto/compare/v1.0.0-alpha.2...v1.0.0-alpha.3) (2022-07-07)

### Bug Fixes

- **core,ui:** remove todo comments ([#1454](https://github.com/logto-io/logto/issues/1454)) ([d5d6c5e](https://github.com/logto-io/logto/commit/d5d6c5ed083364dabaa0220deaa6a22e0350d146))

## [1.0.0-alpha.2](https://github.com/logto-io/logto/compare/v1.0.0-alpha.1...v1.0.0-alpha.2) (2022-07-07)

### Bug Fixes

- **ui:** dark mode seed ([#1426](https://github.com/logto-io/logto/issues/1426)) ([be73dbf](https://github.com/logto-io/logto/commit/be73dbf4ef14cf49779775dd95848ba73904a4b2))
- **ui:** set ui specific i18n storage key ([#1441](https://github.com/logto-io/logto/issues/1441)) ([5b121d7](https://github.com/logto-io/logto/commit/5b121d78551d471125737daf31d4e0505e69e409))

## [1.0.0-alpha.1](https://github.com/logto-io/logto/compare/v1.0.0-alpha.0...v1.0.0-alpha.1) (2022-07-05)

**Note:** Version bump only for package @logto/ui

## [1.0.0-alpha.0](https://github.com/logto-io/logto/compare/v0.1.2-alpha.5...v1.0.0-alpha.0) (2022-07-04)

**Note:** Version bump only for package @logto/ui

### [0.1.2-alpha.5](https://github.com/logto-io/logto/compare/v0.1.2-alpha.4...v0.1.2-alpha.5) (2022-07-03)

**Note:** Version bump only for package @logto/ui

### [0.1.2-alpha.4](https://github.com/logto-io/logto/compare/v0.1.2-alpha.3...v0.1.2-alpha.4) (2022-07-03)

**Note:** Version bump only for package @logto/ui

### [0.1.2-alpha.3](https://github.com/logto-io/logto/compare/v0.1.2-alpha.2...v0.1.2-alpha.3) (2022-07-03)

**Note:** Version bump only for package @logto/ui

### [0.1.2-alpha.2](https://github.com/logto-io/logto/compare/v0.1.2-alpha.1...v0.1.2-alpha.2) (2022-07-02)

**Note:** Version bump only for package @logto/ui

### [0.1.2-alpha.1](https://github.com/logto-io/logto/compare/v0.1.2-alpha.0...v0.1.2-alpha.1) (2022-07-02)

**Note:** Version bump only for package @logto/ui

### [0.1.2-alpha.0](https://github.com/logto-io/logto/compare/v0.1.1-alpha.0...v0.1.2-alpha.0) (2022-07-02)

**Note:** Version bump only for package @logto/ui

### [0.1.1-alpha.0](https://github.com/logto-io/logto/compare/v0.1.0-internal...v0.1.1-alpha.0) (2022-07-01)

### Features

- **connector:** apple ([#966](https://github.com/logto-io/logto/issues/966)) ([7400ed8](https://github.com/logto-io/logto/commit/7400ed8896fdceda6165a0540413efb4e3a47438))
- **console,ui:** generate dark mode color in console ([#1231](https://github.com/logto-io/logto/issues/1231)) ([f72b21d](https://github.com/logto-io/logto/commit/f72b21d1602ab0fb35ef3e7d84f6c8ebd7e18b08))
- **console:** add 404 page in admin console ([0d047fb](https://github.com/logto-io/logto/commit/0d047fbaf115f005615b5df06170e526283d9335))
- **console:** add mobile web tab in preview ([#1214](https://github.com/logto-io/logto/issues/1214)) ([9b6fd4c](https://github.com/logto-io/logto/commit/9b6fd4c417f2ee53375e436c839b711c86403d58))
- **console:** sie form reorg ([#1218](https://github.com/logto-io/logto/issues/1218)) ([2c41334](https://github.com/logto-io/logto/commit/2c413341d1c515049faa130416f7a5e591d10e8a))
- **core,connectors:** update Aliyun logo and add logo_dark to Apple, Github ([#1194](https://github.com/logto-io/logto/issues/1194)) ([98f8083](https://github.com/logto-io/logto/commit/98f808320b1c79c51f8bd6f49e35ca44363ea560))
- **core,console:** social connector targets ([#851](https://github.com/logto-io/logto/issues/851)) ([127664a](https://github.com/logto-io/logto/commit/127664a62f1b1c794569b7fe9d0bfceb7b97dc74))
- **core:** add sign-in-mode ([#1132](https://github.com/logto-io/logto/issues/1132)) ([f640dad](https://github.com/logto-io/logto/commit/f640dad52f2e75620b392114673860138e1aca2c))
- **core:** add socialConnectors details for get sign-in-settings ([#804](https://github.com/logto-io/logto/issues/804)) ([7a922cb](https://github.com/logto-io/logto/commit/7a922cbd331b45443f7f19a8af3dcd9156453079))
- **core:** update connector db schema ([#732](https://github.com/logto-io/logto/issues/732)) ([8e1533a](https://github.com/logto-io/logto/commit/8e1533a70267d459feea4e5174296b17bef84d48))
- **demo-app:** show notification in main flow ([#1038](https://github.com/logto-io/logto/issues/1038)) ([90ca76e](https://github.com/logto-io/logto/commit/90ca76eeb5460b66d2241f137f179bf4d5d6ae37))
- **ui:** add bind social account flow ([#671](https://github.com/logto-io/logto/issues/671)) ([5e251bd](https://github.com/logto-io/logto/commit/5e251bdc0818195d7eb104488bdb8a3194205bdd))
- **ui:** add darkmode logo ([#880](https://github.com/logto-io/logto/issues/880)) ([9fa13a2](https://github.com/logto-io/logto/commit/9fa13a24ae2e1b3024b3ef2169736d27847f04eb))
- **ui:** add global primary color settings ([#871](https://github.com/logto-io/logto/issues/871)) ([0f2827c](https://github.com/logto-io/logto/commit/0f2827ccb873bf30e44209da39803ac6cc839af2))
- **ui:** add mobile terms of use iframe modal ([#947](https://github.com/logto-io/logto/issues/947)) ([4abcda6](https://github.com/logto-io/logto/commit/4abcda6820f0d824d110ee3ddd6d457433dfbf26))
- **ui:** add native sdk guard logic ([#1096](https://github.com/logto-io/logto/issues/1096)) ([147775a](https://github.com/logto-io/logto/commit/147775a8f45dbb5bbf05b3bf1b7c11c0a8acf4a4))
- **ui:** add Notification component ([#994](https://github.com/logto-io/logto/issues/994)) ([8530e24](https://github.com/logto-io/logto/commit/8530e249aa6d63efe594a08f800be4bfb43ed77e))
- **ui:** add social dropdown list for desktop ([#834](https://github.com/logto-io/logto/issues/834)) ([36922b3](https://github.com/logto-io/logto/commit/36922b343f06daa1c7d4125bd0066ec06962123d))
- **ui:** app notification ([#999](https://github.com/logto-io/logto/issues/999)) ([f4e380f](https://github.com/logto-io/logto/commit/f4e380f0b1b815314b24cec1c9013d9f3bb806a7))
- **ui:** display error message on social callback page ([#1097](https://github.com/logto-io/logto/issues/1097)) ([f3b8678](https://github.com/logto-io/logto/commit/f3b8678a8c5e938276208c222242c3fedf4d397a))
- **ui:** implement preview mode ([#852](https://github.com/logto-io/logto/issues/852)) ([ef19fb3](https://github.com/logto-io/logto/commit/ef19fb3d27a84509613b1f1d47819c06e9a6e9d1))
- **ui:** init destop styling foundation ([#787](https://github.com/logto-io/logto/issues/787)) ([5c02ec3](https://github.com/logto-io/logto/commit/5c02ec3bdae162bd83d26c56f7ae34ee6e505ca2))
- **ui:** not found page ([#691](https://github.com/logto-io/logto/issues/691)) ([731ff1c](https://github.com/logto-io/logto/commit/731ff1cbdca76104845dcf3d1223953ce8e5af93))

### Bug Fixes

- `lint:report` script ([#730](https://github.com/logto-io/logto/issues/730)) ([3b17324](https://github.com/logto-io/logto/commit/3b17324d189b2fe47985d0bee8b37b4ef1dbdd2b))
- **console:** socialConnectors in preview data ([#862](https://github.com/logto-io/logto/issues/862)) ([a2cd983](https://github.com/logto-io/logto/commit/a2cd983d97097f86a07f988031b76665958ac24b))
- revert "chore(deps): update parcel monorepo to v2.6.0" ([877bbc0](https://github.com/logto-io/logto/commit/877bbc0d2c5c0559a3fc9a8e801a13ebff2292a6))
- **ui:** add body background color ([#831](https://github.com/logto-io/logto/issues/831)) ([be8b862](https://github.com/logto-io/logto/commit/be8b8628ba345bd8f8832b2123a43e70c236406d))
- **ui:** add default success true for no response api ([#842](https://github.com/logto-io/logto/issues/842)) ([88600c0](https://github.com/logto-io/logto/commit/88600c012c892c969f1e5df7ec5f46874513a058))
- **ui:** add i18n formater for zh-CN list ([#1009](https://github.com/logto-io/logto/issues/1009)) ([ca5c8aa](https://github.com/logto-io/logto/commit/ca5c8aaec1db7ffc330f50fcdc14400e06ad6f54))
- **ui:** catch request exceptions with no response body ([#790](https://github.com/logto-io/logto/issues/790)) ([48de9c0](https://github.com/logto-io/logto/commit/48de9c072bb060f3e5aeb785d7a765a66a0912fe))
- **ui:** fix callback link params for apple ([#985](https://github.com/logto-io/logto/issues/985)) ([362c3a6](https://github.com/logto-io/logto/commit/362c3a6e6ed3cab24a85f9e268509d31430609e4))
- **ui:** fix ci fail ([#708](https://github.com/logto-io/logto/issues/708)) ([da49812](https://github.com/logto-io/logto/commit/da4981216452ee11cf91c8f52a1d50ef18f9a37f))
- **UI:** fix connector target and id used in UI ([#838](https://github.com/logto-io/logto/issues/838)) ([cd46505](https://github.com/logto-io/logto/commit/cd4650508f9b1b4d2051e600afdf1e157dcf0631))
- **ui:** fix count down bug ([#874](https://github.com/logto-io/logto/issues/874)) ([9c1e9ef](https://github.com/logto-io/logto/commit/9c1e9ef7edb39d5d15dcbb21a8789fab78326de5))
- **ui:** fix create account page reload issue ([#832](https://github.com/logto-io/logto/issues/832)) ([e221758](https://github.com/logto-io/logto/commit/e2217584a40098d6bfcd6a745e8e0d982e8936c0))
- **ui:** fix drawer overflow bug ([#984](https://github.com/logto-io/logto/issues/984)) ([b9131e9](https://github.com/logto-io/logto/commit/b9131e97659dece341ba4dd0cb47686a24698dcb))
- **ui:** fix social bug ([#939](https://github.com/logto-io/logto/issues/939)) ([7a17d41](https://github.com/logto-io/logto/commit/7a17d41acf7cc068d0ec5568bcd842db51aa8b39))
- **ui:** fix social native interaction bug ([#772](https://github.com/logto-io/logto/issues/772)) ([2161856](https://github.com/logto-io/logto/commit/2161856bcd33b66c8390b343cc3591ff284be286))
- **ui:** fix some of the bug bash issues ([#1053](https://github.com/logto-io/logto/issues/1053)) ([db1b6d2](https://github.com/logto-io/logto/commit/db1b6d247a3d07f81ff1284b1fdbd3e7ffcc97aa))
- **ui:** fix typo ([#792](https://github.com/logto-io/logto/issues/792)) ([13cd2c1](https://github.com/logto-io/logto/commit/13cd2c100ed32b40da72364d1f4685edd7d6d25a))
- **ui:** fix ui i18n package error ([#713](https://github.com/logto-io/logto/issues/713)) ([34d798b](https://github.com/logto-io/logto/commit/34d798b645f16aff05b3818797b7914b5d2bc9b3))
- **ui:** fix undefined dark-primary-color bug ([#876](https://github.com/logto-io/logto/issues/876)) ([542d878](https://github.com/logto-io/logto/commit/542d878231b98710af6e5a8ba6a5a5f74eee73a3))
- **ui:** hide social signin method if connectors are empty ([#909](https://github.com/logto-io/logto/issues/909)) ([5e0c39e](https://github.com/logto-io/logto/commit/5e0c39e5166072c2c8d729c2e0f714507fd93ba6))
- **ui:** input fields ([#1125](https://github.com/logto-io/logto/issues/1125)) ([20f7ad9](https://github.com/logto-io/logto/commit/20f7ad986353eb0026cbec417eaed3c334279f86))
- **ui:** relocate svg jest config ([#856](https://github.com/logto-io/logto/issues/856)) ([d8c62c1](https://github.com/logto-io/logto/commit/d8c62c14a677d9afa8ce4b2c78cdd8fc8b1ee6c1))
- **ui:** social bind account should back to sign-in page ([#952](https://github.com/logto-io/logto/issues/952)) ([da41369](https://github.com/logto-io/logto/commit/da41369bfd0e444190d33edef6527b32b538dbee))
- **ui:** ui design review fix ([#697](https://github.com/logto-io/logto/issues/697)) ([15dd1a7](https://github.com/logto-io/logto/commit/15dd1a767e9eddfd37a80b47775afbe327b76d5b))
- **ui:** ui refinement ([#855](https://github.com/logto-io/logto/issues/855)) ([1661c81](https://github.com/logto-io/logto/commit/1661c8121a9ed1620a4d8fefd51523d2be261089))
- **ut:** fix ut ([#683](https://github.com/logto-io/logto/issues/683)) ([b0138bd](https://github.com/logto-io/logto/commit/b0138bdc0f2c43f40e20e83b621f3de3d068c171))
