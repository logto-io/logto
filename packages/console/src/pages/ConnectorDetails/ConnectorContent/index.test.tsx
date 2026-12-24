import { ConnectorConfigFormItemType, ConnectorType } from '@logto/connector-kit';
import resources from '@logto/phrases';
import { type ConnectorResponse } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { MemoryRouter } from 'react-router-dom';

import { AppDataContext } from '@/contexts/AppDataProvider';
import {
  createMockConnectorFactory,
  emailSyncSwitch,
  loadConnectorTranslations,
} from '@/test-utils/connector';
import { type EnvTestUtils } from '@/test-utils/env';

import ConnectorContent from '.';

const mockUseApi = jest.fn();
const mockIsReadOnly = jest.fn(() => false);
const warning = resources.en.translation.admin_console.connector_details.email_sync_warning;

jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => mockUseApi() }));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: mockIsReadOnly() } }),
}));
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/ConnectorForm/GoogleOneTapCard', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/ConnectorForm/BasicForm', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/ds-components/CodeEditor', () => ({ __esModule: true, default: () => null }));
jest.mock('../SmsSummary', () => ({ __esModule: true, default: () => null }));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({}));

const clientIdField = {
  key: 'clientId',
  label: 'Client ID',
  type: ConnectorConfigFormItemType.Text,
  placeholder: 'Client ID',
  required: true,
} as const;

const createMockConnector = (overrides: Partial<ConnectorResponse>): ConnectorResponse => ({
  ...createMockConnectorFactory(),
  id: 'test-id',
  connectorId: 'third-party',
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
    <MemoryRouter>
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

beforeAll(loadConnectorTranslations);

beforeEach(() => {
  mockIsReadOnly.mockReturnValue(false);
});

afterEach(async () => {
  await i18next.changeLanguage('en');
});

it('restores the warning state on discard', () => {
  renderConnector(
    createMockConnector({ config: { clientId: 'original', disableEmailSync: true } })
  );
  expect(screen.queryByText(warning)).toBeNull();
  fireEvent.click(getEmailSyncSwitch());
  expect(screen.getByText(warning)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /discard/ }));
  expect(getEmailSyncSwitch().checked).toBe(true);
  expect(screen.queryByText(warning)).toBeNull();
  expect(document.querySelector('[data-submit-action-bar-active]')).toBeNull();
});

it('restores a missing email sync choice on discard and keeps it absent on save', async () => {
  const saveAndReload = renderConnector(createMockConnector({ config: { clientId: 'original' } }));
  expect(screen.getByText(warning)).toBeTruthy();
  fireEvent.click(getEmailSyncSwitch());
  expect(getEmailSyncSwitch().checked).toBe(true);
  expect(screen.queryByText(warning)).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: /discard/ }));
  expect(getEmailSyncSwitch().checked).toBe(false);
  expect(screen.getByText(warning)).toBeTruthy();
  expect(document.querySelector('[data-submit-action-bar-active]')).toBeNull();

  changeClientId();
  const body = await saveAndReload();
  expect(body.config).toStrictEqual({ clientId: 'new-id' });
});

it('keeps a missing email sync choice across language changes', async () => {
  const saveAndReload = renderConnector(
    createMockConnector({ connectorId: 'amazon-universal', config: { clientId: 'original' } })
  );
  await act(async () => {
    await i18next.changeLanguage('zh-CN');
  });
  expect(screen.getByText('禁用电子邮件同步')).toBeTruthy();
  expect(screen.getByText(/电子邮件同步已开启/)).toBeTruthy();
  expect(getEmailSyncSwitch().checked).toBe(false);
  await act(async () => {
    await i18next.changeLanguage('en');
  });
  expect(screen.getByText('Disable Email Sync')).toBeTruthy();
  expect(screen.getByText(/Turn this on.*user profile/)).toBeTruthy();
  changeClientId();
  const body = await saveAndReload();
  expect(body.config).toStrictEqual({ clientId: 'new-id' });
});

it('warns read-only members without enabling the switch', () => {
  mockIsReadOnly.mockReturnValue(true);
  renderConnector(createMockConnector({ config: { disableEmailSync: false } }));
  expect(getEmailSyncSwitch().disabled).toBe(true);
  expect(screen.getByText(warning)).toBeTruthy();
});

it('follows the visibility of a conditional switch', () => {
  renderConnector(
    createMockConnector({
      formItems: [
        clientIdField,
        {
          ...emailSyncSwitch,
          showConditions: [{ targetKey: 'clientId', expectValue: 'new-id' }],
        },
      ],
    })
  );
  expect(screen.queryByText(warning)).toBeNull();
  changeClientId();
  expect(screen.getByText(warning)).toBeTruthy();
});

it('ignores a visible text field with the same key', () => {
  renderConnector(
    createMockConnector({
      formItems: [{ ...emailSyncSwitch, type: ConnectorConfigFormItemType.Text }],
    })
  );
  expect(screen.getByRole('textbox')).toBeTruthy();
  expect(screen.queryByText(warning)).toBeNull();
});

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
    expect(screen.queryAllByText(warning)).toHaveLength(initial ? 0 : 1);
    fireEvent.click(getEmailSyncSwitch());
    expect(screen.queryAllByText(warning)).toHaveLength(expected ? 0 : 1);
    const body = await saveAndReload();

    expect(body.config).toStrictEqual({ clientId: 'original', disableEmailSync: expected });
    expect(body.metadata?.target).toBe(isStandard ? 'custom-target' : undefined);
    expect(getEmailSyncSwitch().checked).toBe(expected);
    expect(screen.queryAllByText(warning)).toHaveLength(expected ? 0 : 1);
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
    expect(document.querySelector('[data-submit-action-bar-active]')).toBeNull();
    changeClientId();
    const body = await saveAndReload();

    expect(body.config).toStrictEqual({
      clientId: 'new-id',
      disableEmailSync: false,
      oneTap: { isEnabled: true },
    });
    expect(getEmailSyncSwitch().checked).toBe(false);
    expect(screen.getByText(warning)).toBeTruthy();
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
    expect(screen.getByText(warning)).toBeTruthy();
    expect(document.querySelector('[data-submit-action-bar-active]')).toBeNull();
    changeClientId();
    const body = await saveAndReload();

    expect(body.config).toStrictEqual({ clientId: 'new-id' });
    expect(getEmailSyncSwitch().checked).toBe(false);
    expect(screen.getByText(warning)).toBeTruthy();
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
  expect(screen.queryByText(warning)).toBeNull();
  changeClientId();
  const body = await saveAndReload();

  expect(body.config).toStrictEqual({ clientId: 'new-id' });
});
