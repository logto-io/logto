import resources from '@logto/phrases';
import { SsoProviderType } from '@logto/schemas';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18next from 'i18next';
import { MemoryRouter } from 'react-router-dom';

import { type ConsoleSsoConnector } from '@/cloud/types/router';
import { contactEmailLink } from '@/consts';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import Experience from '.';

const mockPatch = jest.fn<Promise<unknown>, [path: string, options: { body: unknown }]>();

jest.mock('@/cloud/hooks/use-cloud-api', () => ({
  __esModule: true,
  useCloudApi: () => ({ patch: mockPatch }),
  toastResponseError: jest.fn(),
}));
jest.mock('@/components/FeatureTag', () => ({
  __esModule: true,
  default: () => null,
  BetaTag: () => null,
  CombinedAddOnAndFeatureTag: () => null,
}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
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
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('./DomainManager', () => ({ __esModule: true, default: () => null }));

const warningText =
  resources.en.translation.admin_console.enterprise_sso_details
    .custom_branding_console_sso_visibility_notice;

const data = {
  id: 'sso-connector-id',
  name: 'SAML',
  connectorName: 'Acme SSO',
  providerType: SsoProviderType.SAML,
  branding: {},
  syncProfile: true,
  enableTokenStorage: false,
} as unknown as ConsoleSsoConnector;

const renderExperience = (data: ConsoleSsoConnector) =>
  render(
    <MemoryRouter>
      <Experience data={data} isDeleted={false} onUpdated={jest.fn()} />
    </MemoryRouter>
  );

describe('Console SSO experience details', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    resetMockEnv();
    mockEnv({ isCloud: true });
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

  describe('Logto MFA notice', () => {
    beforeEach(() => {
      mockEnv({ isDevFeaturesEnabled: true });
    });

    it.each([
      {
        bypassMfa: false,
        notice: 'Logto MFA applies to this connector. Contact us to change it.',
      },
      { bypassMfa: true, notice: 'This connector bypasses Logto MFA. Contact us to change it.' },
    ])('shows the text for bypassMfa $bypassMfa', ({ bypassMfa, notice }) => {
      renderExperience({ ...data, bypassMfa });

      const field = screen.getByText('Multi-factor authentication').closest('.field');
      expect(field?.textContent).toBe(`Multi-factor authentication${notice}`);
      expect(within(field as HTMLElement).queryByRole('checkbox')).toBeNull();
      expect(screen.getByRole('link', { name: 'Contact us' }).getAttribute('href')).toBe(
        contactEmailLink
      );
    });

    it.each([
      {
        condition: 'the API does not return the field',
        isDevFeaturesEnabled: true,
        connector: data,
      },
      {
        condition: 'dev features are disabled',
        isDevFeaturesEnabled: false,
        connector: { ...data, bypassMfa: true },
      },
    ])('is hidden when $condition', ({ isDevFeaturesEnabled, connector }) => {
      mockEnv({ isDevFeaturesEnabled });
      renderExperience(connector);

      expect(screen.queryByText('Multi-factor authentication')).toBeNull();
    });

    it('does not send bypassMfa when saving', async () => {
      const connector = { ...data, bypassMfa: true };
      mockPatch.mockResolvedValue(connector);
      renderExperience(connector);

      fireEvent.change(screen.getByPlaceholderText('SAML'), { target: { value: 'New name' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      await waitFor(() => {
        expect(mockPatch).toHaveBeenCalledTimes(1);
      });
      expect(mockPatch.mock.calls[0]?.[1].body).toStrictEqual({
        branding: { displayName: 'New name' },
        syncProfile: true,
      });
    });
  });
});
