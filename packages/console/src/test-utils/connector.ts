import { ConnectorConfigFormItemType, ConnectorType } from '@logto/connector-kit';
import { type ConnectorFactoryResponse } from '@logto/schemas';

export const emailSyncSwitch = {
  key: 'disableEmailSync',
  label: 'Disable email sync',
  type: ConnectorConfigFormItemType.Switch,
} as const;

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
