import type { ConnectorMetadata } from '@logto/connector-kit';
import { ConnectorConfigFormItemType } from '@logto/connector-kit';

export const endpoint = 'https://api.resend.com/emails';

export const defaultMetadata: ConnectorMetadata = {
  id: 'resend-email-service',
  target: 'resend-email',
  platform: null,
  name: {
    en: 'Resend Email',
    'zh-CN': 'Resend 邮件',
  },
  logo: './logo.svg',
  logoDark: './logo-dark.svg',
  description: {
    en: 'Resend is a modern email API for transactional and marketing emails.',
    'zh-CN': 'Resend 是一个面向事务性和营销电子邮件的现代邮件 API 服务。',
  },
  readme: './README.md',
  formItems: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      placeholder: '<your-resend-api-key>',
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
          content:
            'Your Logto sign-in verification code is {{code}}. The code will remain active for 10 minutes.',
        },
        {
          usageType: 'Register',
          type: 'text/plain',
          subject: 'Logto Registration Verification Code',
          content:
            'Your Logto sign-up verification code is {{code}}. The code will remain active for 10 minutes.',
        },
        {
          usageType: 'ForgotPassword',
          type: 'text/plain',
          subject: 'Logto Password Reset Verification Code',
          content:
            'Your Logto password reset verification code is {{code}}. The code will remain active for 10 minutes.',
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
          content:
            'Your Logto verification code is {{code}}. The code will remain active for 10 minutes.',
        },
        {
          usageType: 'UserPermissionValidation',
          type: 'text/plain',
          subject: 'Logto Permission Validation Code',
          content:
            'Your Logto permission validation code is {{code}}. The code will remain active for 10 minutes.',
        },
        {
          usageType: 'BindNewIdentifier',
          type: 'text/plain',
          subject: 'Logto New Identifier Binding Code',
          content:
            'Your Logto new identifier binding code is {{code}}. The code will remain active for 10 minutes.',
        },
        {
          usageType: 'MfaVerification',
          type: 'text/plain',
          subject: 'Logto MFA Verification Code',
          content:
            'Your Logto MFA verification code is {{code}}. The code will remain active for 10 minutes.',
        },
        {
          usageType: 'BindMfa',
          type: 'text/plain',
          subject: 'Logto 2-Step Verification Setup Code',
          content:
            'Your Logto 2-step verification setup code is {{code}}. The code will remain active for 10 minutes.',
        },
      ],
    },
  ],
};
