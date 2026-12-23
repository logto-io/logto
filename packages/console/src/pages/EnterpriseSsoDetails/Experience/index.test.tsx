import resources from '@logto/phrases';
import { SsoProviderType } from '@logto/schemas';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18next from 'i18next';
import { type ComponentProps } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import Experience from '.';

const mockPatch = jest.fn<unknown, [path: string, options: { json: unknown }]>();

jest.mock('@/components/FeatureTag', () => ({
  __esModule: true,
  default: () => null,
  BetaTag: () => null,
  CombinedAddOnAndFeatureTag: () => null,
}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/LearnMore', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/consts', () => ({
  retrieveTokenStorage: 'retrieve-token-storage',
  spInitiatedSsoFlow: 'sp-initiated-sso',
}));
jest.mock('@/scss/modal.module.scss', () => ({}));
// The Cloud client is ESM-only; the page only needs the error class at module scope.
jest.mock('@withtyped/client', () => ({ ResponseError: class extends Error {} }), {
  virtual: true,
});
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ patch: mockPatch }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));
jest.mock('@/hooks/use-user-assets-service', () => ({
  __esModule: true,
  default: () => ({ isReady: false }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({
    match: () => false,
    getPathname: (pathname: string) => pathname,
    getTo: (to: unknown) => to,
    navigate: jest.fn(),
    getUrl: (pathname: string) => new URL(pathname, 'http://localhost'),
  }),
}));

const warningText =
  resources.en.translation.admin_console.enterprise_sso_details.custom_branding_visibility_notice;

type ExperienceData = ComponentProps<typeof Experience>['data'];

const data: ExperienceData = {
  id: 'sso-connector-id',
  name: 'SAML',
  connectorName: 'Acme SSO',
  providerType: SsoProviderType.SAML,
  domains: ['example.com'],
  branding: {},
  syncProfile: true,
  enableTokenStorage: false,
  bypassMfa: true,
};

const { bypassMfa: _, ...dataWithoutBypassMfa } = data;

const renderExperience = (data: ExperienceData) =>
  render(
    <MemoryRouter>
      <Experience data={data} isDeleted={false} isDarkModeEnabled={false} onUpdated={jest.fn()} />
    </MemoryRouter>
  );

const getBypassMfaSwitch = () => screen.getByRole('checkbox', { name: 'Bypass Logto MFA' });

const renameConnector = () => {
  fireEvent.change(screen.getByDisplayValue('Acme SSO'), { target: { value: 'New name' } });
};

const saveAndGetRequestBody = async (updatedConnector: ExperienceData) => {
  mockPatch.mockReturnValue({ json: async () => updatedConnector });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => {
    expect(document.querySelector('[data-submit-action-bar-active]')).toBeNull();
  });

  expect(mockPatch).toHaveBeenCalledTimes(1);
  expect(mockPatch.mock.calls[0]?.[0]).toBe(`api/sso-connectors/${data.id}`);
  return mockPatch.mock.calls[0]?.[1].json;
};

describe('Enterprise SSO experience details', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    resetMockEnv();
    mockPatch.mockReset();
  });

  it('shows the public visibility warning inside the display card', () => {
    renderExperience(data);

    const warning = screen.getByText(warningText);
    const displayCard = screen.getByText('Display').closest('.card');

    expect(displayCard).not.toBeNull();
    expect(within(displayCard as HTMLElement).getByText(warningText)).toBe(warning);
    expect(warning.closest('.alert')).not.toBeNull();
  });

  describe('Bypass Logto MFA', () => {
    beforeEach(() => {
      mockEnv({ isDevFeaturesEnabled: true });
    });

    it.each([true, false])('shows the saved value %s', (bypassMfa) => {
      renderExperience({ ...data, bypassMfa });

      expect(getBypassMfaSwitch()).toHaveProperty('checked', bypassMfa);
    });

    it.each([true, false])('saves a change from %s', async (bypassMfa) => {
      renderExperience({ ...data, bypassMfa });
      fireEvent.click(getBypassMfaSwitch());

      const body = await saveAndGetRequestBody({ ...data, bypassMfa: !bypassMfa });

      expect(body).toHaveProperty('bypassMfa', !bypassMfa);
      expect(getBypassMfaSwitch()).toHaveProperty('checked', !bypassMfa);
    });

    it('discards a change', () => {
      renderExperience(data);
      fireEvent.click(getBypassMfaSwitch());
      expect(getBypassMfaSwitch()).toHaveProperty('checked', false);

      fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

      expect(getBypassMfaSwitch()).toHaveProperty('checked', true);
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('stays on when another field is saved', async () => {
      renderExperience(data);
      renameConnector();

      const body = await saveAndGetRequestBody({ ...data, connectorName: 'New name' });

      expect(body).toMatchObject({ connectorName: 'New name', bypassMfa: true });
      expect(getBypassMfaSwitch()).toHaveProperty('checked', true);
    });

    it.each([
      { condition: 'dev features are disabled', isDevFeaturesEnabled: false, connector: data },
      {
        condition: 'the API does not return the field',
        isDevFeaturesEnabled: true,
        connector: dataWithoutBypassMfa,
      },
    ])('is hidden and not sent when $condition', async ({ isDevFeaturesEnabled, connector }) => {
      mockEnv({ isDevFeaturesEnabled });
      renderExperience(connector);
      expect(screen.queryByRole('checkbox', { name: 'Bypass Logto MFA' })).toBeNull();
      renameConnector();

      const body = await saveAndGetRequestBody({ ...connector, connectorName: 'New name' });

      expect(body).toHaveProperty('connectorName', 'New name');
      expect(body).not.toHaveProperty('bypassMfa');
      expect(screen.queryByRole('checkbox', { name: 'Bypass Logto MFA' })).toBeNull();
    });
  });
});
