import {
  ConnectorConfigFormItemType,
  type ConnectorMetadata,
  TemplateType,
} from '@logto/connector-kit';

export const endpoint = 'https://sms-out.didww.com/outbound_messages';
export const requestTimeout = 5000;

export const defaultMetadata: ConnectorMetadata = {
  id: 'didww-short-message-service',
  target: 'didww',
  platform: null,
  name: { en: 'DIDWW' },
  logo: './logo.svg',
  logoDark: null,
  description: { en: 'Send verification codes through a DIDWW HTTP OUT SMS trunk.' },
  readme: './README.md',
  formItems: [
    {
      key: 'username',
      label: 'Trunk username',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      tooltip: 'Use the credentials of your DIDWW HTTP OUT trunk.',
    },
    {
      key: 'password',
      label: 'Trunk password',
      type: ConnectorConfigFormItemType.Text,
      required: true,
      isConfidential: true,
    },
    {
      key: 'source',
      label: 'Sender ID',
      type: ConnectorConfigFormItemType.Text,
      required: false,
      description:
        'Enter a verified Sender ID or DID number (digits only), or use a campaign ID instead.',
    },
    {
      key: 'campaignId',
      label: 'Campaign ID',
      type: ConnectorConfigFormItemType.Text,
      required: false,
      description: 'Leave Sender ID blank to let DIDWW select a sender from this verification.',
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
