import {
  ConnectorConfigFormItemType,
  type ConnectorMetadata,
  TemplateType,
} from '@logto/connector-kit';

export const endpoint = 'https://api.wayvzgroup.com/v1/messages';
export const requestTimeout = 10_000;

export const defaultMetadata: ConnectorMetadata = {
  id: 'wayvz-short-message-service',
  target: 'wayvz-sms',
  platform: null,
  name: { en: 'WAYVZ SMS' },
  logo: './logo.svg',
  logoDark: null,
  description: { en: 'Send verification codes by SMS through the WAYVZ API.' },
  readme: './README.md',
  formItems: [
    {
      key: 'apiKey',
      label: 'API key',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      isConfidential: true,
      placeholder: 'sk_live_...',
      tooltip: 'Keys that start with sk_test_ use the sandbox: nothing is delivered or charged.',
    },
    {
      key: 'sender',
      label: 'Sender',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      placeholder: 'MyBrand',
      description:
        'A sender name of up to 11 letters or digits, or a number of up to 15 digits, approved on your WAYVZ account.',
    },
    {
      key: 'templates',
      label: 'Templates',
      type: ConnectorConfigFormItemType.Json,
      required: true,
      defaultValue: [
        { usageType: TemplateType.SignIn, content: 'Your sign-in code is {{code}}.' },
        { usageType: TemplateType.Register, content: 'Your registration code is {{code}}.' },
        {
          usageType: TemplateType.ForgotPassword,
          content: 'Your password reset code is {{code}}.',
        },
        {
          usageType: TemplateType.OrganizationInvitation,
          content: 'Your organization invitation code is {{code}}.',
        },
        { usageType: TemplateType.Generic, content: 'Your verification code is {{code}}.' },
        {
          usageType: TemplateType.UserPermissionValidation,
          content: 'Use code {{code}} to confirm this action.',
        },
        {
          usageType: TemplateType.BindNewIdentifier,
          content: 'Use code {{code}} to link this phone number.',
        },
        { usageType: TemplateType.MfaVerification, content: 'Your MFA code is {{code}}.' },
        { usageType: TemplateType.BindMfa, content: 'Use code {{code}} to set up MFA.' },
      ],
    },
  ],
};
