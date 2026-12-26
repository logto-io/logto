const connectors = {
  page_title: 'Connectors',
  title: 'Connectors',
  subtitle: 'Set up connectors to enable passwordless and social sign-in experience',
  create: 'Add Social Connector',
  config_sie_notice: 'You’ve set up connectors. Make sure to configure it in <a>{{link}}</a>.',
  config_sie_link_text: 'sign in experience',
  tab_email_sms: 'Email and SMS connectors',
  tab_social: 'Social connectors',
  connector_name: 'Connector name',
  demo_tip:
    'The maximum number of messages allowed for this demo connector is limited to 100 and is not recommended for deployment in a production environment.',
  social_demo_tip:
    'The demo connector is designed exclusively for demonstration purposes and is not recommended for deployment in a production environment.',
  connector_type: 'Type',
  placeholder_title: 'Social connector',
  placeholder_description:
    'Logto has provided many widely used social sign-in connectors meantime you can create your own with standard protocols.',
  save_and_done: 'Save and Done',
  sms: {
    setup:
      'Send verification codes by SMS using Logto’s built-in service or a third-party provider. <a>Learn more</a>',
    external_setup: 'Connect an SMS provider to send verification codes. <a>Learn more</a>',
    charge:
      'This test sends a real SMS. We charge your prepaid credits when the provider accepts it, even if delivery fails. We refund the Twilio Verify fee because test codes are never verified.',
    rate: '{{country}} · {{price}} per SMS',
    accepted: 'Accepted by provider',
    test_success: 'Check your phone for the test SMS.',
    test_rejected: 'The test SMS was rejected. Check the phone number or try again later.',
    paused: 'SMS sending is paused because your daily limit is $0.',
    limit: 'Your remaining daily budget cannot cover this SMS. Daily spend resets at 00:00 UTC.',
    balance: 'Your prepaid balance cannot cover this SMS.',
    disabled: 'SMS to {{country}} is not enabled.',
    unsaved: 'Save or discard your changes to {{country}} before sending a test SMS.',
    unsupported: 'SMS to {{country}} is not supported.',
    plan: 'Built-in SMS requires Pro or Enterprise.',
    admin: 'Ask a tenant admin to change this setting.',
    edit_limit: 'Edit limit',
    enable: 'Enable country',
    coverage: 'View supported countries',
    verification_limits:
      'Verification codes are valid for {{duration}}, with up to {{attempts}} attempts.',
  },
  type: {
    email: 'Email connector',
    sms: 'SMS connector',
    social: 'Social connector',
  },
  setup_title: {
    email: 'Set up email connector',
    sms: 'Set up SMS connector',
    social: 'Add Social Connector',
  },
  guide: {
    subtitle: 'A step by step guide to configure your connector',
    general_setting: 'General settings',
    parameter_configuration: 'Parameter configuration',
    test_connection: 'Test connection',
    name: 'Name for social sign-in button',
    name_placeholder: 'Enter name for social sign-in button',
    name_tip:
      'The name of the connector button will be displayed as "Continue with {{name}}." Be mindful of the length of the naming in case it gets too long.',
    connector_logo: 'Connector logo',
    connector_logo_tip: 'The logo will be displayed on the connector sign-in button.',
    target: 'Identity provider name',
    target_placeholder: 'Enter connector identity provider name',
    target_tip:
      'The value of “IdP name” can be a unique identifier string to distinguish your social identifies.',
    target_tip_standard:
      'The value of “IdP name” can be a unique identifier string to distinguish your social identifies. This setting cannot be changed after the connector is built.',
    target_tooltip:
      '"IdP name" in Logto social connectors refers to the "source" of your social identities. In Logto design, we do not accept the same "IdP name" of a specific platform to avoid conflicts. You should be very careful before you add a connector since you CAN NOT change its value once you create it. <a>Learn more</a>',
    target_conflict:
      'The IdP name entered matches the existing <span>name</span> connector. Using the same idp name may cause unexpected sign-in behavior where users may access the same account through two different connectors.',
    target_conflict_line2:
      'If you\'d like to replace the current connector with the same identity provider and allow previous users to sign in without registering again, please delete the <span>name</span> connector and create a new one with the same "IdP name".',
    target_conflict_line3:
      'If you\'d like to connect to a different identity provider, please modify the "IdP name" and proceed.',
    config: 'Enter your config JSON',
    sync_profile: 'Sync profile information',
    sync_profile_only_at_sign_up: 'Only sync at sign-up',
    sync_profile_each_sign_in: 'Always do a sync at each sign-in',
    sync_profile_tip:
      "Sync the basic profile from the social provider, such as users' names and their avatars.",
    skip_mfa: {
      title: 'Skip MFA',
      description:
        'Skip standard MFA verification and enrollment for this connector. Explicit user or organization requirements, Adaptive MFA, and MFA requested by the app still apply.',
    },
    enable_token_storage: {
      title: 'Store tokens for persistent API access',
      description:
        'Store access and refresh tokens in the Secret Vault. Allows automated API calls without repeated user consent. Example: let your AI Agent add events to Google Calendar with persistent authorization. <a>Learn how to call third-party APIs</a>',
    },
    callback_uri: 'Redirect URI (Callback URI)',
    callback_uri_description:
      "Redirect URIs are where users are redirected after social authorization. Add all displayed URIs to your IdP's configuration.",
    callback_uri_custom_domain_description:
      'If you use multiple <a>custom domains</a> in Logto, be sure to add all corresponding callback URIs to your IdP to make social login work across every domain.\n\nThe default Logto domain (*.logto.app) is always valid — include it only if you also wish to support logins under that domain.',
    acs_url: 'Assertion consumer service URL',
  },
  platform: {
    universal: 'Universal',
    web: 'Web',
    native: 'Native',
  },
  add_multi_platform: ' supports multiple platform, select a platform to continue',
  drawer_title: 'Connector Guide',
  drawer_subtitle: 'Follow the instructions to integrate your connector',
  unknown: 'Unknown Connector',
  standard_connectors: 'Standard connectors',
  create_form: {
    third_party_connectors:
      'Integrate third-party providers for quick social sign-in, social account linking, and API access. <a>Learn more</a>',
    email_connector_upsell: {
      title: 'Logto built-in email service',
      description:
        'Zero configuration email delivery. Send verification codes and magic links out of the box.',
    },
    standard_connectors: 'Or you can customize your social connector by a standard protocol.',
  },
};

export default Object.freeze(connectors);
