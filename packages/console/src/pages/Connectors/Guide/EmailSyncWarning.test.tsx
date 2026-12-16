import { type ConnectorFactoryResponse } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Profiler } from 'react';
import Modal from 'react-modal';
import { MemoryRouter } from 'react-router-dom';

import { AppDataContext } from '@/contexts/AppDataProvider';
import { createMockConnectorFactory, emailSyncSwitch } from '@/test-utils/connector';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import Guide from '.';

const mockPost = jest.fn(
  (_path: string, _options: { json: { connectorId: string; config: unknown } }) => ({
    json: async () => ({ id: 'created' }),
  })
);
const warning = 'admin_console.connector_details.email_sync_warning';

jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/cloud/hooks/use-cloud-api', () => ({}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => ({ post: mockPost }) }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/ds-components/OverlayScrollbar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Markdown', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ImageInputs', () => ({ __esModule: true, default: () => null }));
jest.mock('@/ds-components/CodeEditor', () => ({ __esModule: true, default: () => null }));
jest.mock('@/scss/modal.module.scss', () => ({}));

const appData = { tenantEndpoint: new URL('https://tenant.example.com') };

const getEmailSyncSwitch = () => {
  const field = screen.getByText(emailSyncSwitch.label).closest<HTMLElement>('.field');
  assert(field, new Error('Missing email sync field'));

  return within(field).getByRole<HTMLInputElement>('checkbox');
};

const renderGuide = (factory: ConnectorFactoryResponse) => {
  const onClose = jest.fn();
  const onWarning = jest.fn();
  const guide = (connector?: ConnectorFactoryResponse) => (
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppDataContext.Provider value={appData}>
        <Profiler
          id="guide"
          onRender={() => {
            if (screen.queryByText(warning)) {
              onWarning();
            }
          }}
        >
          <Guide connector={connector} onClose={onClose} />
        </Profiler>
      </AppDataContext.Provider>
    </MemoryRouter>
  );
  const { container, rerender } = render(guide());
  Modal.setAppElement(container);
  expect(screen.queryByText(warning)).toBeNull();
  rerender(guide(factory));

  return { onWarning, onClose };
};

beforeEach(() => {
  mockPost.mockClear();
  mockEnv({ isDevFeaturesEnabled: true });
});

afterEach(resetMockEnv);

it.each([
  { id: 'oauth2', defaultValue: true, toggle: false, expected: true },
  { id: 'oauth2', defaultValue: true, toggle: true, expected: false },
  { id: 'saml', defaultValue: true, toggle: false, expected: true },
  { id: 'saml', defaultValue: true, toggle: true, expected: false },
  { id: 'third-party', defaultValue: true, toggle: false, expected: true },
  { id: 'third-party', defaultValue: false, toggle: false, expected: false },
  { id: 'third-party', defaultValue: undefined, toggle: true, expected: true },
  { id: 'third-party', defaultValue: undefined, toggle: false, expected: undefined },
])(
  'submits $expected for $id starting at $defaultValue',
  async ({ id, defaultValue, toggle, expected }) => {
    const isStandard = id === 'oauth2' || id === 'saml';
    const { onWarning, onClose } = renderGuide(
      createMockConnectorFactory({
        id,
        isStandard,
        formItems: [{ ...emailSyncSwitch, defaultValue }],
      })
    );
    const checkbox = getEmailSyncSwitch();
    expect(checkbox.checked).toBe(defaultValue ?? false);
    if (defaultValue) {
      expect(onWarning).not.toHaveBeenCalled();
    } else {
      const alert = screen.getByText(warning).closest('.alert');
      expect(alert).toBeTruthy();
      expect(checkbox.closest('.wrapper')?.nextElementSibling).toBe(alert);
    }

    if (isStandard) {
      fireEvent.change(screen.getByPlaceholderText(/name_placeholder/), {
        target: { value: 'Custom' },
      });
      fireEvent.change(screen.getByPlaceholderText(/target_placeholder/), {
        target: { value: 'custom' },
      });
    }

    if (toggle) {
      fireEvent.click(checkbox);
    }
    expect(screen.queryAllByText(warning)).toHaveLength(expected ? 0 : 1);
    fireEvent.click(screen.getByRole('button', { name: /save_and_done/ }));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
    const [path, options] = mockPost.mock.calls[0] ?? [];
    expect(path).toBe('api/connectors');
    expect(options?.json.connectorId).toBe(id);
    expect(JSON.stringify(options?.json.config)).toBe(
      JSON.stringify({ disableEmailSync: expected })
    );
  }
);

it('shows the setup warning when dev features are off', () => {
  mockEnv({ isDevFeaturesEnabled: false });
  renderGuide(createMockConnectorFactory());
  expect(getEmailSyncSwitch().checked).toBe(false);
  expect(screen.getByText(warning)).toBeTruthy();
});
