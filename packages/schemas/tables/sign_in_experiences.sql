/* init_order = 1 */
create type sign_in_mode as enum ('SignIn', 'Register', 'SignInAndRegister');
create type agree_to_terms_policy as enum ('Automatic', 'ManualRegistrationOnly', 'Manual');

create table sign_in_experiences (
  tenant_id varchar(64) not null
    references tenants (id) on update cascade on delete cascade,
  id varchar(21) not null,
  color jsonb /* @use Color */ not null,
  branding jsonb /* @use Branding */ not null,
  hide_logto_branding boolean not null default false,
  language_info jsonb /* @use LanguageInfo */ not null,
  terms_of_use_url varchar(2048),
  privacy_policy_url varchar(2048),
  /** The policy that determines how users agree to the terms of use and privacy policy. */
  agree_to_terms_policy agree_to_terms_policy not null default 'Automatic',
  append_ui_locales_to_terms_urls boolean not null default false,
  sign_in jsonb /* @use SignIn */ not null,
  sign_up jsonb /* @use SignUp */ not null,
  social_sign_in jsonb /* @use SocialSignIn */ not null default '{}'::jsonb,
  social_sign_in_connector_targets jsonb /* @use ConnectorTargets */ not null default '[]'::jsonb,
  sign_in_mode sign_in_mode not null default 'SignInAndRegister',
  custom_css text /* @capability code */,
  custom_content jsonb /* @use CustomContent */ /* @capability code */ not null default '{}'::jsonb,
  custom_ui_assets jsonb /* @use CustomUiAssets */ /* @capability code */,
  custom_ui_csp jsonb /* @use CustomUiCsp */ /* @capability code */ not null default '{}'::jsonb,
  cross_origin_opener_policy varchar(32) /* @use CrossOriginOpenerPolicy */ not null default 'unsafe-none',
  password_policy jsonb /* @use PartialPasswordPolicy */ not null default '{}'::jsonb,
  mfa jsonb /* @use Mfa */ not null default '{}'::jsonb,
  adaptive_mfa jsonb /* @use AdaptiveMfa */ not null default '{}'::jsonb,
  trusted_device jsonb /* @use TrustedDevicePolicy */ not null default '{}'::jsonb,
  show_last_sign_in_method boolean not null default false,
  single_sign_on_enabled boolean not null default false,
  /** Whether to expose SSO connector branding in the public sign-in experience before an email domain matches. */
  sso_branding_before_email_match boolean not null default true,
  support_email text,
  support_website_url text,
  unknown_session_redirect_url text,
  captcha_policy jsonb /* @use CaptchaPolicy */ not null default '{}'::jsonb,
  sentinel_policy jsonb /* @use SentinelPolicy */ not null default '{}'::jsonb,
  email_blocklist_policy jsonb /* @use EmailBlocklistPolicy */ not null default '{}'::jsonb,
  verification_code_policy jsonb /* @use VerificationCodePolicy */ not null default '{}'::jsonb,
  forgot_password_methods jsonb /* @use ForgotPasswordMethods */ default '[]'::jsonb,
  passkey_sign_in jsonb /* @use PasskeySignIn */ not null default '{}'::jsonb,
  /** Nullable by design: null keeps legacy full-catalog behavior, and new rows default to [] to collect no custom profile fields. */
  sign_up_profile_fields jsonb /* @use SignUpProfileFields */ default '[]'::jsonb,
  password_expiration jsonb /* @use PasswordExpirationPolicy */ not null default '{}'::jsonb,
  username_policy jsonb /* @use UsernamePolicy */ not null default ('{
    "caseSensitive": true,
    "minLength": 1,
    "maxLength": 128,
    "allowedChars": {
      "lowercase": true,
      "uppercase": true,
      "numbers": true,
      "underscore": true
    }
  }'::jsonb),
  primary key (tenant_id, id)
);
