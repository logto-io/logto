const oidc_configs = {
  sessions_card_title: 'Logto sessions',
  sessions_card_description:
    "Customize the session policy stored by the Logto authorization server. It records the user's global auth state to enable SSO and allow silent re-authentication across apps.",
  session_max_ttl_in_days: 'Session maximum time to live (TTL) in days',
  session_max_ttl_in_days_tip:
    'An absolute lifetime limit from session creation. Regardless of activity, the session ends when this fixed duration elapses.',
  cloud_private_key_rotation_notice:
    'In Logto Cloud, private key rotation takes effect after a 4-hour grace period.',
  conformance_card_title: 'OIDC conformance',
  conformance_card_description:
    'Choose whether ID tokens and userinfo responses follow the OIDC standard exactly.',
  updated_at_in_seconds: 'Return `updated_at` in seconds',
  updated_at_in_seconds_description:
    'Return `updated_at` in seconds since the Unix epoch, as OIDC requires. When this setting is off, Logto uses its legacy millisecond format. Changing this setting also affects SAML apps that map `updated_at`.',
  demo_apps_card_title: 'Built-in demo apps',
  enable_demo_apps: 'Enable demo apps',
  demo_apps_description:
    'Allow users to try the sign-in experience in Live Preview and test the device authorization flow. Turning this off disables both demo pages and their OIDC clients.',
  demo_apps_disabled_tip: 'Demo apps are disabled for this tenant.',
  demo_apps_settings: 'Go to settings',
  demo_apps_disabled: 'Live Preview is unavailable because demo apps are disabled for this tenant.',
};

export default Object.freeze(oidc_configs);
