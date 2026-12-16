const user_details = {
  page_title: 'User details',
  back_to_users: 'Back to user management',
  created_title: 'This user has been successfully created',
  created_guide: 'Here’s the information to assist the user with their sign-in process.',
  created_email: 'Email address:',
  created_phone: 'Phone number:',
  created_username: 'Username:',
  created_password: 'Password:',
  menu_delete: 'Delete',
  delete_description: 'This action cannot be undone. It will permanently delete the user.',
  deleted: 'The user has been successfully deleted',
  reset_password: {
    reset_title: 'Are you sure you want to reset the password?',
    generate_title: 'Are you sure you want to generate a password?',
    content: "This action cannot be undone. This will update the user's sign-in information.",
    reset_complete: 'The password has been reset',
    generate_complete: 'The password has been generated',
    new_password: 'New password:',
    password: 'Password:',
  },
  expire_password: {
    button: 'Expire',
    title: 'Are you sure you want to expire this password?',
    content:
      'The user will be required to reset their password on the next sign-in. This action cannot be undone.',
    success: "The user's password has been marked as expired.",
    not_enabled_tooltip: 'Password expiration policy is not enabled.',
  },
  tab_settings: 'Settings',
  tab_roles: 'Roles',
  tab_logs: 'User logs',
  tab_organizations: 'Organizations',
  authentication: 'Authentication',
  authentication_description:
    'Each user has a profile containing all user information. It consists of basic data, social identities, and custom data.',
  user_profile: 'User data',
  field_email: 'Email address',
  field_phone: 'Phone number',
  field_username: 'Username',
  field_password: 'Password',
  field_name: 'Name',
  field_avatar: 'Avatar image URL',
  field_avatar_placeholder: 'https://your.cdn.domain/avatar.png',
  field_custom_data: 'Custom data',
  field_custom_data_tip:
    'Additional user info not listed in the pre-defined user properties, such as user-preferred color and language.',
  field_profile: 'Profile',
  field_profile_tip:
    "Additional OpenID Connect standard claims that are not included in user's properties. Note that all unknown properties will be stripped. Please refer to <a>profile property reference</a> for more information.",
  field_connectors: 'Social connections',
  field_sso_connectors: 'Enterprise connections',
  custom_data_invalid: 'Custom data must be a valid JSON object',
  profile_invalid: 'Profile must be a valid JSON object',
  password_already_set: 'Password already set',
  no_password_set: 'No password set',
  connectors: {
    connectors: 'Connectors',
    user_id: 'User ID',
    remove: 'Remove',
    connected: 'This user is connected with multiple social connectors.',
    not_connected: 'The user is not connected to any social connector',
    deletion_confirmation:
      'You are removing the existing <name/> identity. Are you sure you want to continue?',
  },
  sso_connectors: {
    connectors: 'Connectors',
    enterprise_id: 'Enterprise ID',
    connected:
      'This user is connected to multiple enterprise identity providers for Single Sign-On.',
    not_connected:
      'The user is not connected to any enterprise identity providers for Single Sign-On.',
  },
  mfa: {
    field_name: 'Multi-factor authentication',
    require_mfa: 'Require MFA setup',
    require_mfa_description:
      'This user must set up at least one MFA factor before they can complete sign-in. They cannot skip the setup.',
    field_description: 'This user has enabled 2-step verification factors.',
    name_column: 'Multi-Factor',
    implicit_factor_tip:
      'This user has a verified email address or phone number, so it counts for 2-step verification without being set up. To count only users who set it up, change "Email/SMS 2-step verification" on the Multi-factor auth page.',
    not_counted_factor_tip:
      'This factor does not count for 2-step verification, because the user has no matching primary email address or phone number, or the factor is turned off on the Multi-factor auth page. You can remove it.',
    field_description_empty: 'This user has not enabled 2-step verification factors.',
    deletion_confirmation:
      'You are removing the existing <name/> for the 2-step verification. Are you sure you want to continue?',
  },
  passkey: {
    field_name: 'Passkeys',
    field_description_empty: 'This user has not enabled passkey sign-in.',
    deletion_confirmation:
      'You are removing the existing <name/> for passkey sign-in. Are you sure you want to continue?',
  },
  suspended: 'Suspended',
  suspend_user: 'Suspend user',
  suspend_user_reminder:
    'Are you sure you want to suspend this user? The user will be unable to sign in to your app and won’t be able to obtain a new access token after the current one expires. Additionally, any API requests made by this user will fail.',
  suspend_action: 'Suspend',
  user_suspended: 'User has been suspended.',
  reactivate_user: 'Reactivate user',
  reactivate_user_reminder:
    'Are you sure you want to reactivate this user? Doing so will permit any sign-in attempts for this user.',
  reactivate_action: 'Reactivate',
  user_reactivated: 'User has been reactivated.',
  unlock_user: 'Unlock user',
  unlock_user_reminder:
    'Are you sure you want to unlock this user? This will clear all lockouts caused by failed sign-in and security verification attempts. Only unlock manually if you’ve confirmed the user’s identity and ensured no unauthorized access attempts.',
  unlock_action: 'Unlock',
  user_unlocked: 'User has been unlocked.',
  roles: {
    name_column: 'User role',
    description_column: 'Description',
    assign_button: 'Assign roles',
    delete_description:
      'This action will remove this role from this user. The role itself will still exist, but it will no longer be associated with this user.',
    deleted: '{{name}} was successfully removed from this user.',
    assign_title: 'Assign roles to {{name}}',
    assign_subtitle: 'Find appropriate user roles by by searching name, description or role ID.',
    assign_role_field: 'Assign roles',
    role_search_placeholder: 'Search by role name',
    added_text: '{{value, number}} added',
    assigned_user_count: '{{value, number}} users',
    confirm_assign: 'Assign roles',
    role_assigned: 'Successfully assigned role(s)',
    search: 'Search by role name, description or ID',
    empty: 'No role available',
  },
  warning_no_sign_in_identifier:
    'User needs to have at least one of the sign-in identifiers (username, email, phone number or social) to sign in. Are you sure you want to continue?',
  personal_access_tokens: {
    title: 'Personal access token',
    title_other: 'Personal access tokens',
    title_short: 'token',
    empty: 'The user does not have any personal access tokens.',
    create: 'Create new token',
    tip: 'Personal access tokens (PATs) provide a secure way for users to grant access tokens without using their credentials and interactive sign-in. This is useful for CI/CD, scripts, or applications that need to access resources programmatically.',
    value: 'Value',
    created_at: 'Created at',
    expires_at: 'Expires at',
    never: 'Never',
    create_new_token: 'Create new token',
    delete_confirmation:
      'This action cannot be undone. Are you sure you want to delete this token?',
    expired: 'Expired',
    expired_tooltip: 'This token was expired on {{date}}.',
    create_modal: {
      title: 'Create personal access token',
      expiration: 'Expiration',
      expiration_description: 'The token will expire at {{date}}.',
      expiration_description_never:
        'The token will never expire. We recommend setting an expiration date for enhanced security.',
      days: '{{count}} day',
      days_other: '{{count}} days',
      created: 'The token {{name}} has been successfully created.',
    },
    edit_modal: {
      title: 'Edit personal access token',
      edited: 'The token {{name}} has been successfully edited.',
    },
  },
  sessions: {
    title: 'Sessions',
    description:
      'Manage sessions maintained by the Logto Authorization Server. Revoking a Logto session here prevents automatic consent on future authorization requests.',
    field_name: 'Sessions',
    multiple_signed_in: 'This user has signed into multiple devices or browsers.',
    not_found: 'No active Logto sessions found. The user is not currently signed in on any device.',
    name_column: 'Name',
    session_id_column: 'Session ID',
    location_column: 'Location',
    browser_on_os: '{{browser}} on {{os}}',
    user: 'User',
    applications: 'Applications',
    signed_in_at: 'Last signed in',
    ip: 'IP',
    browser_name: 'Browser name',
    os_name: 'OS name',
    device_model: 'Device model',
    revoke_session: 'Revoke session',
    revoke_session_confirmation:
      'If you remove this session, users will be forced to re-authentication.',
  },
  third_party_apps: {
    title: 'Third-party apps',
    description:
      'Use Logto as your identity provider to authorize third-party apps. View and manage the apps this user has granted access to.',
    field_name: 'Authorized third-party apps',
    multiple_authorized: 'This user has authorized multiple third-party apps and services.',
    not_authorized: 'This user has not authorized any third-party apps or services yet.',
    name_column: 'Name',
    app_id_column: 'App ID',
    access_created_at_column: 'Access created at',
    no_active_device_authorizations: 'No active device authorizations',
    revoke_access_title: 'Revoke access?',
    revoke_access_description:
      "This will revoke the app's access to this user's account across devices. The user must reauthorize to restore access. Previously issued access tokens may remain valid until they expire.",
    organizations: 'Organizations:',
    show_more: 'Show {{count}} more',
    show_less: 'Show less',
    revoke_organization_access: 'Revoke access',
    revoke_organization_access_title: 'Revoke {{app}}’s access to {{organization}}?',
    revoke_organization_access_description:
      'This revokes {{user}}’s consent for {{app}} to access {{organization}}. {{user}}’s membership and other authorizations won’t change.',
    revoke_all: 'Revoke all access',
    revoke_all_title: 'Revoke all access for {{app}}?',
    revoke_all_description:
      'This revokes {{app}}’s access to {{user}}’s account on all devices and clears all organization consents for this app. {{user}} will need to authorize it again.',
    revoke_organizations_description:
      'This clears all of {{user}}’s saved organization consents for {{app}}: {{organizations}}.',
    token_warning: 'Previously issued access tokens may remain valid until they expire.',
    revoke_organization_access_failed:
      'Couldn’t revoke {{app}}’s access to {{organization}}. Please try again later.',
    clear_failed: 'Couldn’t clear organization access. No device grants were revoked.',
    grants_failed:
      'Couldn’t revoke {{count}} device authorization for {{app}}. Please try again later.',
    grants_failed_other:
      'Couldn’t revoke {{count}} device authorizations for {{app}}. Please try again later.',
    cleanup_failed: 'A grant for {{app}} was revoked, but session cleanup was incomplete.',
  },
  connections: {
    title: 'Connection',
    description:
      'The user links third-party accounts for social sign-in, enterprise SSO, or resources access.',
    token_status_column: 'Token status',
    token_status: {
      active: 'Active',
      expired: 'Expired',
      inactive: 'Inactive',
      not_applicable: 'Not applicable',
      available: 'Available',
      not_available: 'Not available',
    },
  },
};

export default Object.freeze(user_details);
