import { ConnectorConfigFormItemType, ConnectorType } from '@logto/connector-kit';
import { type ConnectorResponse } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { AppDataContext } from '@/contexts/AppDataProvider';
import { type EnvTestUtils } from '@/test-utils/env';

import ConnectorContent from '.';

const mockUseApi = jest.fn();

jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => mockUseApi() }));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));
jest.mock('@/hooks/use-available-domains', () => ({ __esModule: true, default: () => [] }));
jest.mock('@/hooks/use-documentation-url', () => ({
  __esModule: true,
  default: () => ({ getDocumentationUrl: jest.fn() }),
}));
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/ConnectorTester', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ConnectorForm/GoogleOneTapCard', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/ConnectorForm/BasicForm', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/ds-components/CodeEditor', () => ({ __esModule: true, default: () => null }));
jest.mock('./EmailServiceConnectorForm', () => ({ __esModule: true, default: () => null }));
jest.mock('../SmsSummary', () => ({ __esModule: true, default: () => null }), { virtual: true });
jest.mock('@/cloud/hooks/use-cloud-api', () => ({}));

const emailSyncSwitch = {
  key: 'disableEmailSync',
  label: 'Disable email sync',
  type: ConnectorConfigFormItemType.Switch,
} as const;
const clientIdField = {
  key: 'clientId',
  label: 'Client ID',
  type: ConnectorConfigFormItemType.Text,
  placeholder: 'Client ID',
  required: true,
} as const;

const createMockConnector = (overrides: Partial<ConnectorResponse>): ConnectorResponse => ({
  id: 'test-id',
  connectorId: 'third-party',
  name: { en: 'Test' },
  description: { en: 'Test connector' },
  target: 'custom-target',
  logo: '',
  logoDark: null,
  readme: '',
  platform: null,
  type: ConnectorType.Social,
  metadata: { name: { en: 'Test' } },
  syncProfile: true,
  enableTokenStorage: false,
  formItems: [clientIdField, emailSyncSwitch],
  config: {},
  ...overrides,
});

const appData = { tenantEndpoint: new URL('https://tenant.example.com') };

const renderConnector = (connector: ConnectorResponse) => {
  const patch = jest.fn((_path: string, { json }: { json: Partial<ConnectorResponse> }) => ({
    json: async () => ({ ...connector, config: json.config }),
  }));
  mockUseApi.mockReturnValue({ patch });
  const onConnectorUpdated = jest.fn<void, [ConnectorResponse?]>();
  const page = (data: ConnectorResponse) => (
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppDataContext.Provider value={appData}>
        <ConnectorContent
          isDeleted={false}
          connectorData={data}
          onConnectorUpdated={onConnectorUpdated}
        />
      </AppDataContext.Provider>
    </MemoryRouter>
  );
  const { unmount } = render(page(connector));

  return async () => {
    fireEvent.click(screen.getByRole('button', { name: /save_changes/ }));
    await waitFor(() => {
      expect(onConnectorUpdated).toHaveBeenCalledTimes(1);
    });
    expect(patch).toHaveBeenCalledWith(`api/connectors/${connector.id}`, expect.anything());
    const saved = onConnectorUpdated.mock.calls[0]?.[0];
    const body = patch.mock.calls[0]?.[1].json;
    assert(saved && body, new Error('Missing connector update'));
    expect(saved.config).toStrictEqual(body.config);
    unmount();
    render(page(saved));

    return body;
  };
};

const getEmailSyncSwitch = () => screen.getByRole<HTMLInputElement>('checkbox');
const changeClientId = () => {
  fireEvent.change(screen.getByPlaceholderText('Client ID'), { target: { value: 'new-id' } });
};

describe.each([
  { connectorId: 'oauth2', isStandard: true },
  { connectorId: 'third-party', isStandard: false },
])('$connectorId', ({ connectorId, isStandard }) => {
  it.each([
    { initial: true, expected: false },
    { initial: false, expected: true },
  ])('saves and reloads a change from $initial to $expected', async ({ initial, expected }) => {
    const saveAndReload = renderConnector(
      createMockConnector({
        connectorId,
        isStandard,
        formItems: [clientIdField, { ...emailSyncSwitch, defaultValue: false }],
        config: { clientId: 'original', disableEmailSync: initial },
      })
    );
    expect(getEmailSyncSwitch().checked).toBe(initial);
    fireEvent.click(getEmailSyncSwitch());
    const body = await saveAndReload();

    expect(body.config).toStrictEqual({ clientId: 'original', disableEmailSync: expected });
    expect(body.metadata?.target).toBe(isStandard ? 'custom-target' : undefined);
    expect(getEmailSyncSwitch().checked).toBe(expected);
  });

  it('keeps a saved false and config managed by other forms', async () => {
    const saveAndReload = renderConnector(
      createMockConnector({
        connectorId,
        isStandard,
        config: {
          clientId: 'original',
          disableEmailSync: false,
          oneTap: { isEnabled: true },
          empty: '',
          other: false,
        },
      })
    );
    changeClientId();
    const body = await saveAndReload();

    expect(body.config).toStrictEqual({
      clientId: 'new-id',
      disableEmailSync: false,
      oneTap: { isEnabled: true },
    });
    expect(getEmailSyncSwitch().checked).toBe(false);
  });

  it.each<{ name: string; config: ConnectorResponse['config'] }>([
    { name: 'legacy connector', config: { clientId: 'original' } },
    { name: 'draft', config: {} },
  ])('leaves an untouched choice absent on a $name', async ({ config }) => {
    const saveAndReload = renderConnector(
      createMockConnector({
        connectorId,
        isStandard,
        config,
        formItems: [clientIdField, { ...emailSyncSwitch, defaultValue: true }],
      })
    );
    expect(getEmailSyncSwitch().checked).toBe(false);
    changeClientId();
    const body = await saveAndReload();

    expect(body.config).toStrictEqual({ clientId: 'new-id' });
    expect(getEmailSyncSwitch().checked).toBe(false);
  });
});

it.each([
  { name: 'email', type: ConnectorType.Email, item: emailSyncSwitch },
  { name: 'SMS', type: ConnectorType.Sms, item: emailSyncSwitch },
  {
    name: 'same-key text field',
    type: ConnectorType.Social,
    item: {
      ...emailSyncSwitch,
      type: ConnectorConfigFormItemType.Text as const,
      showConditions: [{ targetKey: 'clientId', expectValue: 'other' }],
    },
  },
  {
    name: 'unrelated switch',
    type: ConnectorType.Social,
    item: { ...emailSyncSwitch, key: 'other' },
  },
])('keeps falsy cleanup for $name', async ({ type, item }) => {
  const saveAndReload = renderConnector(
    createMockConnector({
      type,
      formItems: [clientIdField, item],
      config: { clientId: 'original', disableEmailSync: false, other: false },
    })
  );
  changeClientId();
  const body = await saveAndReload();

  expect(body.config).toStrictEqual({ clientId: 'new-id' });
});
