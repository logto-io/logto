import type { ConnectorMetadata } from '@logto/connector-kit';
import { ConnectorConfigFormItemType, TemplateType } from '@logto/connector-kit';

export const baseUrl = 'https://api.iranpayamak.com';

export const patternEndpoint = `${baseUrl}/ws/v1/sms/pattern`;

export const simpleEndpoint = `${baseUrl}/ws/v1/sms/simple`;

export const defaultTimeout = 5000;

export const defaultCodeVariable = 'code';

const defaultTemplates = [
  {
    usageType: TemplateType.SignIn,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto sign-in verification code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.Register,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto sign-up verification code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.ForgotPassword,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto password change verification code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.OrganizationInvitation,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto organization invitation code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.Generic,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto verification code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.UserPermissionValidation,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto permission validation code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.BindNewIdentifier,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto new identifier binding code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.MfaVerification,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto MFA verification code is {{code}}. The code will remain active for 10 minutes.',
  },
  {
    usageType: TemplateType.BindMfa,
    codeVariable: defaultCodeVariable,
    content:
      'Your Logto 2-step verification setup code is {{code}}. The code will remain active for 10 minutes.',
  },
];

export const defaultMetadata: ConnectorMetadata = {
  id: 'farazsms-short-message-service',
  target: 'farazsms',
  platform: null,
  name: {
    en: 'Faraz SMS',
  },
  logo: './logo.svg',
  logoDark: null,
  description: {
    en: 'Faraz SMS is an Iranian SMS gateway for OTP and transactional messages.',
  },
  readme: './README.md',
  formItems: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      isConfidential: true,
      placeholder: '<api-key>',
      tooltip: 'Create an access key in the Faraz SMS panel under web-service settings.',
    },
    {
      key: 'lineNumber',
      label: 'Line number',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      placeholder: '<sender-line>',
      tooltip: 'The sender line number from your Faraz SMS account.',
    },
    {
      key: 'templates',
      label: 'Templates',
      type: ConnectorConfigFormItemType.Json,
      required: true,
      defaultValue: defaultTemplates,
      description:
        'Add patternCode to send OTP through a Faraz SMS pattern. Leave patternCode empty to send the content text as a simple SMS.',
    },
  ],
};
