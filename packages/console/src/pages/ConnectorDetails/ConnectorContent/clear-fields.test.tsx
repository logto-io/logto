import { ConnectorConfigFormItemType, ConnectorType } from '@logto/connector-kit';
import { type ConnectorResponse } from '@logto/schemas';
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
jest.mock('../SmsSummary', () => ({ __esModule: true, default: () => null }));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({}));

const appData = { tenantEndpoint: new URL('https://tenant.example.com') };

const renderConnector = (type: ConnectorType) => {
  const connector: ConnectorResponse = {
    id: 'test-id',
    connectorId: 'test-connector',
    name: { en: 'Test' },
    description: { en: 'Test connector' },
    target: 'test',
    logo: '',
    logoDark: null,
    readme: '',
    platform: null,
    type,
    metadata: {},
    syncProfile: false,
    enableTokenStorage: false,
    formItems: [
      { key: 'host', label: 'Host', type: ConnectorConfigFormItemType.Text, required: true },
      {
        key: 'replyTo',
        label: 'Reply To',
        type: ConnectorConfigFormItemType.Text,
        placeholder: 'Reply To',
      },
      {
        key: 'timeout',
        label: 'Timeout',
        type: ConnectorConfigFormItemType.Number,
        placeholder: 'Timeout',
      },
    ],
    config: {
      host: 'example.com',
      replyTo: 'old@example.com',
      timeout: 5000,
      managedElsewhere: { isEnabled: true },
    },
  };
  const patch = jest.fn((_path: string, { json }: { json: Pick<ConnectorResponse, 'config'> }) => ({
    json: async () => ({ ...connector, config: json.config }),
  }));
  const post = jest.fn((_path: string, _options: { json: Pick<ConnectorResponse, 'config'> }) => ({
    json: async () => ({}),
  }));
  mockUseApi.mockReturnValue({ patch, post });

  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppDataContext.Provider value={appData}>
        <ConnectorContent
          isDeleted={false}
          connectorData={connector}
          onConnectorUpdated={jest.fn()}
        />
      </AppDataContext.Provider>
    </MemoryRouter>
  );

  return { patch, post };
};

const clearField = (placeholder: string) => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value: '' } });
};

describe.each([ConnectorType.Email, ConnectorType.Sms, ConnectorType.Social])(
  '%s connector',
  (type) => {
    it.each([
      {
        field: 'text',
        placeholder: 'Reply To',
        expected: { host: 'example.com', timeout: 5000, managedElsewhere: { isEnabled: true } },
      },
      {
        field: 'number',
        placeholder: 'Timeout',
        expected: {
          host: 'example.com',
          replyTo: 'old@example.com',
          managedElsewhere: { isEnabled: true },
        },
      },
    ])('removes a cleared $field field on save', async ({ placeholder, expected }) => {
      const { patch } = renderConnector(type);
      clearField(placeholder);
      fireEvent.click(screen.getByRole('button', { name: /save_changes/ }));

      await waitFor(() => {
        expect(patch).toHaveBeenCalledTimes(1);
      });
      expect(patch.mock.calls[0]?.[1].json.config).toStrictEqual(expected);
    });
  }
);

it('omits cleared fields from the connector tester request', async () => {
  const { post } = renderConnector(ConnectorType.Email);
  clearField('Reply To');
  clearField('Timeout');
  fireEvent.change(screen.getByPlaceholderText(/test_email_placeholder/), {
    target: { value: 'to@example.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: /connector_details\.send/ }));

  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(post.mock.calls[0]?.[1].json.config).toStrictEqual({ host: 'example.com' });
});
