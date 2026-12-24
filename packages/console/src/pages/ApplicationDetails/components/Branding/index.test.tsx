import {
  ApplicationType,
  type ApplicationApiResponse,
  type ApplicationSignInExperience,
} from '@logto/schemas';
import { noop } from '@silverhand/essentials';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';
import { type UseFormRegister } from 'react-hook-form';
import useSWR, { SWRConfig } from 'swr';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import Branding from '.';
import useApplicationSignInExperienceSWR from './use-application-sign-in-experience-swr';

const mockPut = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@withtyped/client', () => ({ ResponseError: class extends Error {} }), {
  virtual: true,
});
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => ({ put: mockPut }) }));
jest.mock('@/hooks/use-documentation-url', () => ({
  __esModule: true,
  default: () => ({ getDocumentationUrl: (path: string) => path }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@/consts', () => ({ appSpecificBrandingLink: '', logtoThirdPartyAppBrandingLink: '' }));
jest.mock('@/components/FormCard', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <section>{children}</section>,
  FormCardSkeleton: () => null,
}));
jest.mock('@/components/FeatureTag', () => ({
  __esModule: true,
  default: () => null,
  BetaTag: () => null,
  CombinedAddOnAndFeatureTag: () => null,
}));
jest.mock('@/components/ImageInputs', () => ({
  __esModule: true,
  default: ({ register }: { readonly register: UseFormRegister<ApplicationSignInExperience> }) => (
    <input aria-label="Logo URL" {...register('branding.logoUrl')} />
  ),
  themeToLogoName: {},
}));
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('./NonThirdPartyBrandingForm', () => ({ __esModule: true, default: () => null }));
jest.mock('./use-application-sign-in-experience-swr', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('./use-sign-in-experience-swr', () => {
  const data = {
    color: { primaryColor: '#123456', darkPrimaryColor: '#abcdef', isDarkModeEnabled: true },
  };

  return { __esModule: true, default: () => ({ data, mutate: jest.fn() }) };
});

const application: ApplicationApiResponse = {
  tenantId: 'tenant_id',
  id: 'application_id',
  name: 'App A',
  secret: 'secret',
  description: null,
  type: ApplicationType.SPA,
  oidcClientMetadata: { redirectUris: [], postLogoutRedirectUris: [] },
  customClientMetadata: {},
  protectedAppMetadata: null,
  customData: {},
  isThirdParty: false,
  appLevelAccessControlEnabled: false,
  createdAt: 0,
};

const emptyData: ApplicationSignInExperience = {
  tenantId: 'tenant_id',
  applicationId: 'application_id',
  color: {},
  branding: {},
  customCss: null,
  termsOfUseUrl: null,
  privacyPolicyUrl: null,
  agreeToTermsPolicy: null,
  displayName: null,
};

const noOverridesNotice = 'admin_console.application_details.branding.app_level_sie_no_overrides';

const mockExperience = (data: ApplicationSignInExperience) => {
  const mutate = jest.fn();

  // @ts-expect-error -- partial SWR response
  jest.mocked(useApplicationSignInExperienceSWR).mockReturnValue({ data, mutate });
  return mutate;
};

const renderBranding = (data: ApplicationSignInExperience) => {
  mockExperience(data);
  render(<Branding isActive application={application} />);
};

const getSaveButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'admin_console.general.save_changes' });
const getTermsInput = () => screen.getAllByRole<HTMLInputElement>('textbox')[0]!;

describe('app-level sign-in experience switch', () => {
  beforeEach(() => {
    mockEnv({ isDevFeaturesEnabled: true });
    mockPut.mockReset().mockReturnValue({ json: async () => emptyData });
  });

  afterEach(resetMockEnv);

  it('blocks saving until a setting is customized', async () => {
    renderBranding(emptyData);
    expect(screen.queryByText(noOverridesNotice)).toBeNull();

    fireEvent.click(screen.getByRole('checkbox'));

    expect(await screen.findByText(noOverridesNotice)).not.toBeNull();
    expect(getSaveButton().disabled).toBe(true);

    fireEvent.change(getTermsInput(), { target: { value: 'https://example.com/terms' } });

    await waitFor(() => {
      expect(getSaveButton().disabled).toBe(false);
    });
    expect(screen.queryByText(noOverridesNotice)).toBeNull();
  });

  it('blocks clearing the last override but allows turning the switch off', async () => {
    renderBranding({ ...emptyData, termsOfUseUrl: 'https://example.com/terms' });

    fireEvent.change(getTermsInput(), { target: { value: '' } });

    expect(await screen.findByText(noOverridesNotice)).not.toBeNull();
    expect(getSaveButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox'));

    await waitFor(() => {
      expect(getSaveButton().disabled).toBe(false);
    });
    fireEvent.click(getSaveButton());

    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledTimes(1);
    });
  });
});

const renderWithList = (
  app: ApplicationApiResponse,
  key: string,
  fetcher: () => Promise<unknown>
) =>
  renderHook((showList: boolean) => useSWR(showList ? key : null, fetcher), {
    initialProps: true,
    wrapper: ({ children }) => (
      <SWRConfig value={{ provider: () => new Map() }}>
        {children}
        <Branding isActive application={app} />
      </SWRConfig>
    ),
  });

describe('application list after a branding save', () => {
  afterEach(resetMockEnv);

  const oldBranding = { logoUrl: 'https://example.com/old.png' };
  const newBranding = { logoUrl: 'https://example.com/new.png' };

  it.each([
    { isThirdParty: false, cached: oldBranding, expected: {} },
    { isThirdParty: true, cached: oldBranding, expected: newBranding },
    { isThirdParty: true, cached: {}, expected: newBranding },
    { isThirdParty: true, cached: undefined, expected: undefined },
  ])(
    'shows $expected on return with cached branding $cached',
    async ({ isThirdParty, cached, expected }) => {
      mockEnv({ isDevFeaturesEnabled: true });
      const app = { ...application, isThirdParty };
      const mutate = mockExperience({ ...emptyData, branding: cached ?? oldBranding });
      const branding = isThirdParty ? newBranding : {};
      mockPut.mockReturnValue({ json: async () => ({ ...emptyData, branding }) });

      const key = `api/applications?page=2&page_size=20&isThirdParty=${isThirdParty}&search=app&includeBranding=true`;
      const otherApp = { ...app, id: 'other', branding: oldBranding };
      const page = [[{ ...app, branding: cached }, otherApp], 42, false];
      const fetcher = jest.fn().mockResolvedValueOnce(page).mockReturnValue(new Promise(noop));
      const { result, rerender } = renderWithList(app, key, fetcher);
      await waitFor(() => {
        expect(result.current.data).toEqual(page);
      });

      rerender(false);
      if (isThirdParty) {
        fireEvent.change(screen.getByLabelText('Logo URL'), {
          target: { value: newBranding.logoUrl },
        });
      } else {
        fireEvent.click(screen.getByRole('checkbox'));
      }
      fireEvent.click(getSaveButton());
      await waitFor(() => {
        expect(mutate).toHaveBeenCalledTimes(1);
      });

      rerender(true);
      expect(result.current.data).toEqual([[{ ...app, branding: expected }, otherApp], 42, false]);
      await waitFor(() => {
        expect(fetcher).toHaveBeenCalledTimes(2);
      });
    }
  );

  it.each([
    { enabled: true, query: '' },
    { enabled: false, query: '' },
    { enabled: false, query: '&includeBranding=true' },
  ])('skips list refresh for enabled=$enabled, query=$query', async ({ enabled, query }) => {
    mockEnv({ isDevFeaturesEnabled: enabled });
    const mutate = mockExperience({ ...emptyData, branding: oldBranding });
    mockPut.mockReturnValue({ json: async () => emptyData });
    const fetcher = jest.fn(async () => [[application], 1]);
    renderWithList(application, 'api/applications?page=1&page_size=20' + query, fetcher);

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(getSaveButton());
    await waitFor(() => {
      expect(mutate).toHaveBeenCalledTimes(1);
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
