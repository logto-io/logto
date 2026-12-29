import type { ConnectorMetadata } from '@logto/connector-kit';
import { ConnectorConfigFormItemType } from '@logto/connector-kit';

export const endpoint = 'https://sendery.co/api/v1/emails';
export const defaultTimeout = 5000;

export const defaultMetadata: ConnectorMetadata = {
  id: 'sendery-email-service',
  target: 'sendery-email',
  platform: null,
  name: {
    en: 'Sendery Email',
  },
  logo: './logo.svg',
  logoDark: null,
  description: {
    en: 'Send verification codes and invitations with published Sendery templates.',
  },
  readme: './README.md',
  formItems: [
    {
      key: 'apiKey',
      label: 'Project API Key',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      isConfidential: true,
      placeholder: '<your-sendery-project-api-key>',
    },
    {
      key: 'supportedLocales',
      label: 'Supported languages',
      type: ConnectorConfigFormItemType.Text,
      required: false,
      placeholder: 'en, fr-CA, ja',
      description:
        'Enter comma-separated language tags published for every template. Leave blank to use each template’s default language.',
    },
    {
      key: 'templates',
      label: 'Templates',
      type: ConnectorConfigFormItemType.Json,
      required: true,
      defaultValue: [
        { usageType: 'SignIn', template: 'logto-sign-in' },
        { usageType: 'Register', template: 'logto-register' },
        { usageType: 'ForgotPassword', template: 'logto-forgot-password' },
        { usageType: 'OrganizationInvitation', template: 'logto-organization-invitation' },
        { usageType: 'Generic', template: 'logto-generic' },
        { usageType: 'UserPermissionValidation', template: 'logto-permission-validation' },
        { usageType: 'BindNewIdentifier', template: 'logto-bind-identifier' },
        { usageType: 'MfaVerification', template: 'logto-mfa-verification' },
        { usageType: 'BindMfa', template: 'logto-bind-mfa' },
      ],
    },
  ],
};
