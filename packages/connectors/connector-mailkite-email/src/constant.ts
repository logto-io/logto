import type { ConnectorMetadata } from '@logto/connector-kit';
import { ConnectorConfigFormItemType } from '@logto/connector-kit';

export const endpoint = 'https://api.mailkite.dev/v1/send';

export const defaultTimeout = 5000;

export const defaultMetadata: ConnectorMetadata = {
  id: 'mailkite-email-service',
  target: 'mailkite-email',
  platform: null,
  name: {
    en: 'MailKite Email',
    'zh-CN': 'MailKite 邮件',
  },
  logo: './logo.svg',
  logoDark: './logo-dark.svg',
  description: {
    en: 'MailKite is a developer email API for sending transactional mail and receiving inbound mail on your own domain.',
    'zh-CN': 'MailKite 是面向开发者的邮件 API，可在自有域名上发送事务性邮件并接收入站邮件。',
  },
  readme: './README.md',
  formItems: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      placeholder: '<your-mailkite-api-key>',
      isConfidential: true,
    },
    {
      key: 'sender',
      label: 'Sender Email',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      placeholder: 'noreply@example.com',
    },
    {
      key: 'senderName',
      label: 'Sender Name',
      type: ConnectorConfigFormItemType.Text,
      required: false,
      placeholder: 'Logto',
    },
    {
      key: 'templates',
      label: 'Templates',
      type: ConnectorConfigFormItemType.Json,
      required: true,
      defaultValue: [
        {
          usageType: 'SignIn',
          type: 'text/plain',
          subject: 'Logto Sign-In Verification Code',
          content: 'Your Logto sign-in verification code is {{code}}.',
        },
        {
          usageType: 'Register',
          type: 'text/plain',
          subject: 'Logto Registration Verification Code',
          content: 'Your Logto sign-up verification code is {{code}}.',
        },
        {
          usageType: 'ForgotPassword',
          type: 'text/plain',
          subject: 'Logto Password Reset Verification Code',
          content: 'Your Logto password reset verification code is {{code}}.',
        },
        {
          usageType: 'OrganizationInvitation',
          type: 'text/plain',
          subject: 'Logto Organization Invitation',
          content:
            'You have been invited to join an organization. Your invitation link is {{link}}.',
        },
        {
          usageType: 'Generic',
          type: 'text/plain',
          subject: 'Logto Verification Code',
          content: 'Your Logto verification code is {{code}}.',
        },
        {
          usageType: 'UserPermissionValidation',
          type: 'text/plain',
          subject: 'Logto Permission Validation Code',
          content: 'Your Logto permission validation code is {{code}}.',
        },
        {
          usageType: 'BindNewIdentifier',
          type: 'text/plain',
          subject: 'Logto New Identifier Binding Code',
          content: 'Your Logto new identifier binding code is {{code}}.',
        },
        {
          usageType: 'MfaVerification',
          type: 'text/plain',
          subject: 'Logto MFA Verification Code',
          content: 'Your Logto MFA verification code is {{code}}.',
        },
        {
          usageType: 'BindMfa',
          type: 'text/plain',
          subject: 'Logto 2-Step Verification Setup Code',
          content: 'Your Logto 2-step verification setup code is {{code}}.',
        },
      ],
    },
  ],
};
