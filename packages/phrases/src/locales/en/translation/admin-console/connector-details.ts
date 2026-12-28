const connector_details = {
  page_title: 'Connector details',
  back_to_connectors: 'Back to connectors',
  check_readme: 'Check README',
  settings: 'General settings',
  settings_description:
    'Integrate third-party providers for quick social sign-in and social account linking',
  setting_description_with_token_storage_supported:
    'Integrate third-party providers for quick social sign-in, social account linking, and API access.',
  email_connector_settings_description:
    'Integrate with your email delivery provider to enable passwordless email registration and sign-in for end-users.',
  email_sync: {
    label: 'Disable Email Sync',
    description:
      'Turn this on to stop syncing the email address from the provider to the user profile.',
    tips: {
      'amazon-universal':
        'Amazon does not indicate whether it has verified the email field. With sync off, the address remains only in rawData.',
      'azuread-universal':
        'Microsoft Graph does not indicate whether the mail attribute is verified. A directory administrator can set it to any address. With sync off, the address remains only in rawData.',
      'dingtalk-web':
        'DingTalk does not indicate whether it has verified the email field. With sync off, the address remains only in rawData.',
      'facebook-universal':
        'Facebook does not indicate whether it has verified the email field. With sync off, the address remains only in rawData.',
      'feishu-web':
        'Feishu does not report the verification status of the email field. A tenant administrator imports this address as contact information. With sync off, the address remains only in rawData.',
      'naver-universal':
        'Naver does not report the verification status of the email field. Users can specify an external address. With sync off, the address remains only in rawData.',
      'wecom-universal':
        'WeCom does not report the verification status of the email field. An administrator or a contact sync can change the address. With sync off, the address remains only in rawData.',
      oauth2:
        'OAuth 2.0 does not specify how to report whether the address mapped to email from the user info endpoint is verified. With sync off, the address remains only in rawData.',
      saml: 'SAML defines no standard way to indicate whether the attribute mapped to email in Profile Mapping is verified. Disabling sync excludes the address from the synced profile.',
    },
  },
  email_sync_warning:
    'Email sync is on. Logto may link accounts by email. Make sure the provider verifies that users own their email addresses.',
  parameter_configuration: 'Parameter configuration',
  test_connection: 'Test',
  save_error_empty_config: 'Please enter config',
  send: 'Send',
  send_error_invalid_format: 'Invalid input',
  edit_config_label: 'Enter your JSON here',
  test_email_sender: 'Test your email connector',
  test_sms_sender: 'Test your SMS connector',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+1 555-123-4567',
  test_message_sent: 'Test message sent',
  test_sender_description:
    'Logto uses the "Generic" template for testing. You will receive a message if your connector is rightly configured.',
  options_change_email: 'Change email connector',
  options_change_sms: 'Change SMS connector',
  connector_deleted: 'The connector has been successfully deleted',
  type_email: 'Email connector',
  type_sms: 'SMS connector',
  type_social: 'Social connector',
  in_used_social_deletion_description:
    'This connector is in-use in your sign in experience. By deleting, <name/> sign in experience will be deleted in sign in experience settings. You will need to reconfigure it if you decide to add it back.',
  in_used_passwordless_deletion_description:
    'This {{name}} is in-use in your sign-in experience. By deleting, your sign-in experience will not work properly until you resolve the conflict. You will need to reconfigure it if you decide to add it back.',
  deletion_description:
    'You are removing this connector. It cannot be undone, and you will need to reconfigure it if you decide to add it back.',
  logto_email: {
    total_email_sent: 'Total email sent: {{value, number}}',
    total_email_sent_tip:
      'Logto utilizes SendGrid for secure and stable built-in email. It’s completely free to use. <a>Learn more</a>',
    hosted_email_usage: {
      daily: 'Daily <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Daily <value>{{usage, number}}</value>',
      monthly: 'Monthly <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Monthly <value>{{usage, number}}</value>',
      tip: 'Free and Development plans include daily and monthly built-in email service limits.',
      email: 'Built-in email',
      count_only: 'No overage charges',
      billing_starts: 'Overage billing starts with the first cycle on or after {{date}}.',
      rate: '{{rate}} per 1,000 extra emails',
      overage: 'Overage: {{cost}}',
      banner: {
        low_balance:
          'Your email allowance is running low. <wallet>Top up</wallet> to keep sending once it runs out.',
        insufficient_balance:
          'Built-in email sending has stopped. <wallet>Top up</wallet> to cover additional emails.',
        spend_limit:
          'Built-in email sending has stopped. <wallet>Check your daily email spend limit</wallet>.',
        approaching_both:
          'Your email allowance is running low. <wallet>Top up and raise your daily email spend limit</wallet> to keep sending once it runs out.',
        blocked_by_both:
          'Built-in email sending has stopped. <wallet>Top up and raise your daily email spend limit</wallet> to resume sending.',
        approaching:
          "You're approaching your Logto built-in email service sending limit. <provider>Connect your own email provider</provider>, or <upgrade>upgrade your plan</upgrade> to keep using the Logto built-in email service.",
        reached:
          "You've reached your Logto built-in email service sending limit, which may interrupt sign-in emails. <provider>Connect your own email provider</provider>, or <upgrade>upgrade your plan</upgrade> to keep using the Logto built-in email service.",
      },
    },
    email_template_title: 'Email Template',
    template_description:
      'Built-in email uses default templates for seamless delivery of verification emails. No configuration is required, and you can customize basic brand information.',
    template_description_link_text: 'View templates',
    description_action_text: 'View templates',
    from_email_field: 'From email',
    sender_name_field: 'Sender name',
    sender_name_tip:
      'Customize the sender name for emails. If left empty, "Verification" will be used as the default name.',
    sender_name_placeholder: 'Your sender name',
    company_information_field: 'Company information',
    company_information_description:
      'Display your company name, address, or zip code in the bottom of emails to enhance authenticity.',
    company_information_placeholder: "Your company's basic information",
    email_logo_field: 'Email logo',
    email_logo_tip:
      'Display your brand logo in the top of emails. Use the same image for both light mode and dark mode.',
    urls_not_allowed: 'URLs are not allowed',
    test_notes: 'Logto uses the “Generic” template for testing.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description: 'Google One Tap is a secure and easy way for users to sign in to your website.',
    enable_google_one_tap: 'Enable Google One Tap',
    enable_google_one_tap_description:
      "Enable Google One Tap in your sign-in experience: Let users quickly sign up or sign in with their Google account if they're already signed in on their device.",
    configure_google_one_tap: 'Configure Google One Tap',
    auto_select: 'Auto-select credential if possible',
    close_on_tap_outside: 'Cancel the prompt if user click/tap outside',
    itp_support: 'Enable <a>Upgraded One Tap UX on ITP browsers</a>',
  },
  sign_in_experience: {
    in_use: 'Enabled for sign-in ',
    not_in_use: 'Disabled for sign-in ',
  },
  email_logs: {
    title: 'Email logs',
    time: 'Time',
    recipient: 'Recipient',
    recipient_placeholder: 'Search by full recipient address',
    template_type: 'Template type',
    status: 'Status',
    status_sent: 'Sent',
    status_failed: 'Failed',
    language_tag: 'Language',
    provider_message_id: 'Provider message ID',
  },
};

export default Object.freeze(connector_details);
