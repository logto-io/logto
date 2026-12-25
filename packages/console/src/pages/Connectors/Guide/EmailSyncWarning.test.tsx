import resources from '@logto/phrases';
import { type ConnectorFactoryResponse } from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { Profiler } from 'react';
import Modal from 'react-modal';
import { MemoryRouter } from 'react-router-dom';

import { AppDataContext } from '@/contexts/AppDataProvider';
import {
  createMockConnectorFactory,
  emailSyncSwitch,
  getEmailSyncField,
  loadConnectorTranslations,
} from '@/test-utils/connector';
import { type EnvTestUtils } from '@/test-utils/env';

import Guide from '.';

const mockPost = jest.fn(
  (_path: string, _options: { json: { connectorId: string; config: unknown } }) => ({
    json: async () => ({ id: 'created' }),
  })
);
const warning = resources.en.translation.admin_console.connector_details.email_sync_warning;

jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/cloud/hooks/use-cloud-api', () => ({}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => ({ post: mockPost }) }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/components/ConnectorTester', () => ({ __esModule: true, default: () => null }));
jest.mock('@/ds-components/OverlayScrollbar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Markdown', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ImageInputs', () => ({ __esModule: true, default: () => null }));
jest.mock('@/ds-components/CodeEditor', () => ({ __esModule: true, default: () => null }));
jest.mock('@/scss/modal.module.scss', () => ({}));

const appData = { tenantEndpoint: new URL('https://tenant.example.com') };

const renderGuide = (factory: ConnectorFactoryResponse) => {
  const onClose = jest.fn();
  const onWarning = jest.fn();
  const guide = (connector?: ConnectorFactoryResponse) => (
    <MemoryRouter>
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

beforeAll(loadConnectorTranslations);

beforeEach(() => {
  mockPost.mockClear();
});

it('shows the email sync switch once in General settings', () => {
  renderGuide(createMockConnectorFactory());
  const block = screen.getByText(emailSyncSwitch.label).closest('.block');
  expect(block?.textContent).toContain('general_setting');
});

it('omits email sync when the connector has no switch', () => {
  renderGuide(createMockConnectorFactory({ formItems: [] }));
  expect(screen.queryByText(emailSyncSwitch.label)).toBeNull();
  expect(screen.queryByText(warning)).toBeNull();
});

it('uses the English switch and Amazon help from the Console', () => {
  renderGuide(
    createMockConnectorFactory({
      id: 'amazon-universal',
      formItems: [{ ...emailSyncSwitch, label: 'Package label', defaultValue: true }],
    })
  );
  const field = getEmailSyncField('Disable Email Sync');
  expect(field.getByText(/Turn this on.*user profile/)).toBeTruthy();
  fireEvent.click(field.getByRole('tab'));
  expect(screen.getByText(/Amazon.*verified.*rawData/)).toBeTruthy();
});

describe('email sync in Simplified Chinese', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('zh-CN');
  });

  afterAll(async () => {
    await i18next.changeLanguage('en');
  });

  it.each([
    { id: 'amazon-universal', tip: /Amazon.*验证.*rawData/ },
    { id: 'azuread-universal', tip: /Microsoft Graph.*mail 属性.*目录管理员/ },
    { id: 'dingtalk-web', tip: /钉钉.*验证.*rawData/ },
    { id: 'facebook-universal', tip: /Facebook.*验证.*rawData/ },
    { id: 'feishu-web', tip: /飞书.*租户管理员.*导入/ },
    { id: 'naver-universal', tip: /Naver.*外部电子邮件地址/ },
    { id: 'wecom-universal', tip: /企业微信.*管理员.*通讯录同步/ },
    { id: 'oauth2', tip: /OAuth 2\.0.*用户信息端点.*email/ },
    { id: 'saml', tip: /SAML.*Profile Mapping.*email.*不含该地址/ },
  ])('shows the switch, warning and verification guidance for $id', ({ id, tip }) => {
    renderGuide(
      createMockConnectorFactory({
        id,
        isStandard: id === 'oauth2' || id === 'saml',
        formItems: [{ ...emailSyncSwitch, defaultValue: true }],
      })
    );
    const field = getEmailSyncField('禁用电子邮件同步');
    expect(field.getByText(/开启后.*用户资料/)).toBeTruthy();
    expect(screen.queryByText(/电子邮件同步已开启/)).toBeNull();
    fireEvent.click(field.getByRole('checkbox'));
    expect(field.getByText(/电子邮件同步已开启/)).toBeTruthy();
    fireEvent.click(field.getByRole('tab'));
    expect(screen.getByText(tip)).toBeTruthy();
  });

  it('keeps the help supplied by a third-party connector', () => {
    renderGuide(
      createMockConnectorFactory({
        formItems: [
          {
            ...emailSyncSwitch,
            label: 'Custom label',
            description: 'Custom description',
            tooltip: 'Custom tip',
          },
        ],
      })
    );
    const field = getEmailSyncField('Custom label');
    expect(field.getByText('Custom description')).toBeTruthy();
    fireEvent.click(field.getByRole('tab'));
    expect(screen.getByText('Custom tip')).toBeTruthy();
  });
});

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
    const checkbox = getEmailSyncField(emailSyncSwitch.label).getByRole<HTMLInputElement>(
      'checkbox'
    );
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
