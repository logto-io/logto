const domain = {
  status: {
    connecting: 'Connecting...',
    in_use: 'In use',
    failed_to_connect: 'Failed to connect',
  },
  update_endpoint_notice:
    'Don’t forget to update the domain for the Social connector callback URI and Logto endpoint in your application if you want to use a custom domain for the features.',
  error_hint:
    'Make sure to update your DNS records. We will continue to check every {{value}} seconds.',
  custom: {
    custom_domain: 'Custom Domains',
    custom_domain_description:
      'Use your own domain for sign-in. If you use Cloudflare DNS, you can leave the proxy enabled when adding the CNAME record.',
    custom_domain_field: 'Custom domains',
    custom_domain_placeholder: 'auth.domain.com',
    add_custom_domain_field: 'Add a custom domain',
    custom_domains_field: 'Custom domains',
    add_domain: 'Add domain',
    invalid_domain_format:
      'Please provide a valid domain URL with a minimum of three parts, e.g. "auth.domain.com."',
    verify_domain: 'Verify domain',
    enable_ssl: 'Enable SSL',
    checking_dns_tip:
      'After you configuring the DNS records, the process will run automatically and may take up to 24 hours. You can leave this interface while it’s running.',
    enable_ssl_tip:
      'Enable SSL will run automatically and may take up to 24 hours. You can leave this interface while it’s running.',
    generating_dns_records: 'Generating the DNS records...',
    add_dns_records: 'Please add these DNS records to your DNS provider.',
    dns_table: {
      type_field: 'Type',
      name_field: 'Name',
      value_field: 'Value',
    },
    deletion: {
      delete_domain: 'Delete domain',
      reminder: 'Delete custom domain',
      description: 'Are you sure you want to delete this custom domain?',
      in_used_description:
        'Are you sure you want to delete this custom domain "<span>{{domain}}</span>"?',
      in_used_tip:
        'If you’ve set up this custom domain in your social connector provider or application endpoint before, you’ll need to modify the URI to the Logto default domain "<span>{{domain}}</span>" first. This is necessary for the social sign-in button to work properly.',
      deleted: 'Delete custom domain successfully!',
    },
    config_custom_domain_description:
      'Configure custom domains to set up the following features: applications, social connectors, and enterprise connectors.',
    verification_files: {
      title: 'Domain verification files',
      description:
        'Serve small text or JSON files from this custom domain to verify domain ownership with third-party services.',
      add: 'Add verification file',
      empty: 'No verification files configured.',
      path: 'File path',
      content_type: 'Content type',
      content_type_text: 'Plain text',
      content_type_json: 'JSON',
      content: 'File content',
      content_placeholder: 'Paste the exact verification file content',
      required: 'This field is required.',
      invalid_path:
        'Use a filename with an extension at the domain root, or a path under /.well-known/. Only letters, numbers, dots, hyphens, and underscores are supported.',
      duplicate_path: 'A verification file already uses this path.',
      content_too_long: 'File content must not exceed 16,384 characters.',
      invalid_json: 'Enter valid JSON content.',
    },
  },
  default: {
    disabled: 'Disabled',
    active_custom_domain_required:
      'Keep at least one custom domain active while the default domain is disabled.',
    disable_title: 'Disable the default domain?',
    disable_notice:
      'Public requests to {{domain}} will stop working. Update SDK endpoints, token issuers and callback URLs first. Passkeys registered on this domain won’t work on a custom domain.',
    default_domain: 'Default domain',
    default_domain_description:
      'Logto offers a pre-configured default domain, ready to use without any additional setup. This default domain serves as a backup option even if you enabled a custom domain.',
    default_domain_field: 'Logto default domain',
  },
  custom_endpoint_note:
    'You can customize the domain name of these endpoints as your required. Choose either "{{custom}}" or "{{default}}".',
  custom_social_callback_url_note:
    'You can customize the domain name of this URI to match your application’s endpoint. Choose either "{{custom}}" or "{{default}}".',
  custom_acs_url_note:
    'You can customize the domain name of this URI to match your identity provider assertion consumer service URL. Choose either "{{custom}}" or "{{default}}".',
  switch_custom_domain_tip:
    'Switch your domain to view the corresponding endpoint. Add more domains via <a>custom domains</a>.',
  switch_saml_app_domain_tip:
    'Switch your domain to view the corresponding URLs. For SAML protocols, metadata URLs can be hosted on any accessible domain. However, the selected domain determines the SSO service URL that SPs use to redirect end users for authentication, which affects the login experience and URL visibility.',
  switch_saml_connector_domain_tip:
    "Switch domains to view corresponding URLs. The selected domain determines your ACS URL, which affects where users are redirected after SSO login. Choose the domain that matches your application's expected redirect behavior.",
};

export default Object.freeze(domain);
