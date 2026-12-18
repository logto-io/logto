import { z } from 'zod';

import { type CustomClientMetadata } from '../foundations/index.js';
import { type ToZodObject } from '../utils/zod.js';

import { inSeconds } from './date.js';

export const tenantIdKey = 'tenant_id';

export const oidcRoutes = Object.freeze({
  codeVerification: '/oidc/device',
} as const);

export const defaultGrantTtlInDays = 180;

export const customClientMetadataDefault = Object.freeze({
  idTokenTtl: inSeconds.oneHour,
  refreshTokenTtlInDays: 14,
  rotateRefreshToken: true,
} as const satisfies Partial<CustomClientMetadata>);

export enum ExtraParamsKey {
  /**
   * @deprecated Use {@link FirstScreen} instead.
   * @see {@link InteractionMode} for the available values.
   */
  InteractionMode = 'interaction_mode',
  /**
   * The first screen to show for the user.
   *
   * @see {@link FirstScreen} for the available values.
   */
  FirstScreen = 'first_screen',
  /**
   * Directly sign in via the specified method. Note that the method must be properly configured
   * in Logto.
   *
   * @remark
   * The format of the value for this key is one of the following:
   *
   * - `social:<target>` (Use a social connector with the specified target, e.g. `social:google`)
   * - `sso:<connector-id>` (Use the specified SSO connector, e.g. `sso:123456`)
   */
  DirectSignIn = 'direct_sign_in',
  /**
   * Override the default sign-in experience configuration with the settings from the specified
   * organization ID.
   */
  OrganizationId = 'organization_id',
  /**
   * Provides a hint about the login identifier the user might use.
   * This can be used to pre-fill the identifier field **only on the first screen** of the sign-in/sign-up flow.
   */
  LoginHint = 'login_hint',
  /**
   * The end-users preferred languages to use for the client application, represented as a space-separated list of BCP47 language tags.
   * E.g. `en` or `en-US` or `en-US en`.
   *
   * @see {@link https://openid.net/specs/openid-connect-core-1_0.html#rfc.section.13.2.1}
   */
  UiLocales = 'ui_locales',
  /**
   * Specifies the identifier used in the identifier sign-in or identifier register page.
   *
   * This parameter is applicable only when first_screen is set to either `FirstScreen.IdentifierSignIn` or `FirstScreen.IdentifierRegister`.
   * Multiple identifiers can be provided in the identifier parameter, separated by spaces.
   *
   * If the provided identifier is not supported in the Logto sign-in experience configuration, it will be ignored,
   * and if no one of them is supported, it will fallback to the sign-in / sign-up method value set in the sign-in experience configuration.
   *
   * @see {@link SignInIdentifier} for available values.
   */
  Identifier = 'identifier',
  /**
   * The one-time token used as a proof for the user's identity. Example use case: Magic link.
   */
  OneTimeToken = 'one_time_token',
  /**
   * The Google One Tap credential JWT token for external website integration.
   */
  GoogleOneTapCredential = 'google_one_tap_credential',
  /**
   * Overrides the theme that the sign-in experience would otherwise resolve from the end-user's
   * OS settings, so an application with its own light / dark toggle can keep Logto in sync.
   *
   * The parameter is ignored when dark mode is disabled in the sign-in experience configuration,
   * and an unrecognized value is ignored without affecting the other parameters.
   *
   * The available values are `light` and `dark`.
   */
  Theme = 'theme',
  /**
   * Ask the end-user to confirm before the sign-in experience redirects back to the client after a
   * successful sign-in, by showing a "Return to the app / Continue" page.
   *
   * It works around iOS `ASWebAuthenticationSession`, which closes as soon as it sees the callback
   * URL and dismisses the system "Save Password" prompt with it.
   *
   * The only available value is `password`: confirm only when the end-user entered a password in
   * the sign-in experience.
   *
   * Omit it to redirect right away. An unrecognized value is ignored without affecting the other
   * parameters.
   */
  ConfirmRedirectPolicy = 'confirm_redirect_policy',
}

/** @deprecated Use {@link FirstScreen} instead. */
export enum InteractionMode {
  SignIn = 'signIn',
  SignUp = 'signUp',
}

export enum FirstScreen {
  SignIn = 'sign_in',
  Register = 'register',
  ResetPassword = 'reset_password',
  IdentifierSignIn = 'identifier:sign_in',
  IdentifierRegister = 'identifier:register',
  SingleSignOn = 'single_sign_on',
  /** @deprecated Use snake_case 'sign_in' instead. */
  SignInDeprecated = 'signIn',
}

export const extraParamsObjectGuard = z
  .object({
    [ExtraParamsKey.InteractionMode]: z.nativeEnum(InteractionMode),
    [ExtraParamsKey.FirstScreen]: z.nativeEnum(FirstScreen),
    [ExtraParamsKey.DirectSignIn]: z.string(),
    [ExtraParamsKey.OrganizationId]: z.string(),
    [ExtraParamsKey.LoginHint]: z.string(),
    [ExtraParamsKey.UiLocales]: z.string(),
    [ExtraParamsKey.Identifier]: z.string(),
    [ExtraParamsKey.OneTimeToken]: z.string(),
    [ExtraParamsKey.GoogleOneTapCredential]: z.string(),
    [ExtraParamsKey.Theme]: z.string(),
    [ExtraParamsKey.ConfirmRedirectPolicy]: z.string(),
  })
  .partial() satisfies ToZodObject<ExtraParamsObject>;

export type ExtraParamsObject = Partial<{
  [ExtraParamsKey.InteractionMode]: InteractionMode;
  [ExtraParamsKey.FirstScreen]: FirstScreen;
  [ExtraParamsKey.DirectSignIn]: string;
  [ExtraParamsKey.OrganizationId]: string;
  [ExtraParamsKey.LoginHint]: string;
  [ExtraParamsKey.UiLocales]: string;
  [ExtraParamsKey.Identifier]: string;
  [ExtraParamsKey.OneTimeToken]: string;
  [ExtraParamsKey.GoogleOneTapCredential]: string;
  [ExtraParamsKey.Theme]: string;
  [ExtraParamsKey.ConfirmRedirectPolicy]: string;
}>;
