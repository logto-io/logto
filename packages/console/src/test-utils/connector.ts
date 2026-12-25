import { ConnectorConfigFormItemType, ConnectorType } from '@logto/connector-kit';
import resources from '@logto/phrases';
import { type ConnectorFactoryResponse } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { screen, within } from '@testing-library/react';
import i18next from 'i18next';

export const loadConnectorTranslations = () => {
  const { connector_details: connectorDetails } = resources.en.translation.admin_console;
  i18next.addResourceBundle(
    'en',
    'translation',
    {
      admin_console: { connector_details: connectorDetails },
    },
    true
  );
  i18next.addResourceBundle('zh-CN', 'translation', resources['zh-CN'].translation);
};

export const emailSyncSwitch = {
  key: 'disableEmailSync',
  label: 'Disable Email Sync',
  type: ConnectorConfigFormItemType.Switch,
} as const;

export const getEmailSyncField = (label: string) => {
  const field = screen.getByText(label).closest<HTMLElement>('.field');
  assert(field, new Error('Missing email sync field'));

  return within(field);
};

export const createMockConnectorFactory = (
  overrides: Partial<ConnectorFactoryResponse> = {}
): ConnectorFactoryResponse => ({
  id: 'third-party',
  name: { en: 'Test' },
  description: { en: 'Test connector' },
  target: 'custom-target',
  logo: '',
  logoDark: null,
  readme: '',
  platform: null,
  type: ConnectorType.Social,
  formItems: [emailSyncSwitch],
  ...overrides,
});
