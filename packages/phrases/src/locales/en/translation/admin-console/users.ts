const users = {
  page_title: 'User management',
  title: 'User management',
  subtitle:
    'Manage user identities including creating users, editing user information, viewing user logs, password resets and deleting users.',
  create: 'Add user',
  create_subtitle: 'Provide at least one of the following fields to proceed.',
  error_missing_identifier: 'You must provide at least one identifier to create a user.',
  user_name: 'User',
  application_name: 'From application',
  latest_sign_in: 'Latest sign in',
  create_form_username: 'Username',
  create_form_password: 'Password',
  create_form_name: 'Full name',
  placeholder_name: 'John/Jane Doe',
  placeholder_email: 'jdoe@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+1 (555) 555-5555',
  unnamed: 'Unnamed',
  search: 'Search by name, email, phone or username',
  check_user_detail: 'Check user detail',
  placeholder_title: 'User management',
  placeholder_description:
    'Each user has a profile containing all user information. It consists of basic data, social identities, and custom data.',
  dev_tenant_data_retention_notice:
    'In dev tenants, user accounts older than 90 days are automatically deleted. <a>Learn more</a>',
  retention: {
    unlinked_notice:
      'In dev tenants, user accounts older than 90 days are automatically deleted. Link this tenant to a Pro or Enterprise tenant, then choose which test users to retain. <a>Learn more</a>',
    linked_notice:
      'Logto Cloud deletes accounts older than 90 days in this development tenant unless they’re retained. <a>Learn more</a>',
    retained: 'Retained',
    counter: '{{total}} of {{limit}} retained',
    retain: 'Retain user',
    stop: 'Stop retaining',
    stop_title: 'Stop retaining {{name}}?',
    stop_warning:
      'Logto Cloud will delete this account at the next scheduled cleanup if it’s more than 90 days old by then.',
    limit_reached: 'All {{limit}} spots are in use, so stop retaining another user first.',
    saved: 'User retained.',
    stopped: 'User is no longer retained.',
    unlinked: 'This tenant is no longer linked to a production tenant.',
  },
};

export default Object.freeze(users);
