import {
  ApplicationType,
  type ApplicationApiResponse,
  type ApplicationSignInExperience,
} from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import Branding from '.';
import useApplicationSignInExperienceSWR from './use-application-sign-in-experience-swr';

type MockPutResponse = { json: () => Promise<ApplicationSignInExperience> };
type MockPutBody = { json: Record<string, unknown> };

const mockPut = jest.fn<MockPutResponse, [string, MockPutBody]>();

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
jest.mock('@/hooks/use-user-assets-service', () => ({
  __esModule: true,
  default: () => ({ isReady: false, isLoading: false }),
}));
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
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/CustomCssEditorField', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/ds-components/ColorPicker', () => ({
  __esModule: true,
  default: () => null,
}));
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

const savedBranding: ApplicationSignInExperience['branding'] = {
  logoUrl: 'https://logto.io/logo.svg',
  darkLogoUrl: 'https://logto.io/logo-dark.svg',
  favicon: 'https://logto.io/favicon.ico',
  darkFavicon: 'https://logto.io/favicon-dark.ico',
};

const savedData: ApplicationSignInExperience = {
  tenantId: 'tenant_id',
  applicationId: 'application_id',
  color: {},
  branding: savedBranding,
  customCss: null,
  termsOfUseUrl: 'https://logto.io/terms',
  privacyPolicyUrl: null,
  agreeToTermsPolicy: null,
  displayName: null,
};

const renderBranding = (data: ApplicationSignInExperience) => {
  // @ts-expect-error -- partial SWR response
  jest.mocked(useApplicationSignInExperienceSWR).mockReturnValue({ data, mutate: jest.fn() });
  render(<Branding isActive application={application} />);
};

const expectSavedBrandingInputs = async () => {
  expect(await screen.findByDisplayValue(savedBranding.logoUrl ?? '')).toBeTruthy();
  expect(screen.getByDisplayValue(savedBranding.darkLogoUrl ?? '')).toBeTruthy();
  expect(screen.getByDisplayValue(savedBranding.favicon ?? '')).toBeTruthy();
  expect(screen.getByDisplayValue(savedBranding.darkFavicon ?? '')).toBeTruthy();
};

describe('app-level sign-in experience discard', () => {
  beforeEach(() => {
    mockEnv({ isDevFeaturesEnabled: true });
    mockPut.mockReset().mockReturnValue({ json: async () => savedData });
  });

  afterEach(resetMockEnv);

  it('preserves saved branding after turning the switch off and discarding', async () => {
    renderBranding(savedData);
    await expectSavedBrandingInputs();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(screen.queryByDisplayValue(savedBranding.logoUrl ?? '')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.discard' }));
    await expectSavedBrandingInputs();

    fireEvent.change(screen.getByDisplayValue(savedData.termsOfUseUrl ?? ''), {
      target: { value: 'https://logto.io/terms-updated' },
    });

    await waitFor(() => {
      expect(
        screen.getByRole<HTMLButtonElement>('button', {
          name: 'admin_console.general.save_changes',
        }).disabled
      ).toBe(false);
    });
    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.save_changes' }));

    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledTimes(1);
    });

    const request = mockPut.mock.calls.at(0);
    expect(request?.[0]).toBe('api/applications/application_id/sign-in-experience');
    expect(request?.[1].json).toMatchObject({
      branding: savedBranding,
      termsOfUseUrl: 'https://logto.io/terms-updated',
    });
  });
});
