import resources from '@logto/phrases';
import { BuildIntegrityStatus, LicenseEnv, ReservedPlanId, ossDefaultQuota } from '@logto/schemas';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type * as React from 'react';
import { MemoryRouter } from 'react-router-dom';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';
import { type License } from '@/types/license';

import LicenseDetails from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/components/FormCard', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <section>{children}</section>,
}));
jest.mock('@/components/SkuName', () => ({
  __esModule: true,
  default: ({ skuId }: { readonly skuId: string }) => <span>{skuId}</span>,
}));
jest.mock('../InstallForm', () => ({
  __esModule: true,
  default: () => null,
}));

const baseLicense: License = {
  plan: ReservedPlanId.SelfHostedPro,
  env: LicenseEnv.Production,
  quota: { ...ossDefaultQuota, hideLogtoBranding: true, samlApplicationsLimit: null },
  expiresAt: '2027-01-01T00:00:00.000Z',
  installedAt: '2026-09-01T00:00:00.000Z',
  lastRefreshedAt: '2026-10-01T00:00:00.000Z',
  graceEndsAt: '2026-10-31T00:00:00.000Z',
};

const renderDetails = (license: License) =>
  render(
    <MemoryRouter>
      <LicenseDetails license={license} />
    </MemoryRouter>
  );

describe('LicenseDetails build integrity', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    resetMockEnv();
    mockEnv({ isDevFeaturesEnabled: true });
  });

  it('shows Official status without an alert notification', () => {
    renderDetails({ ...baseLicense, buildIntegrity: BuildIntegrityStatus.Official });

    expect(screen.getByText('Build')).not.toBeNull();
    expect(screen.getByText('Official')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'View terms' })).toBeNull();
  });

  it.each([
    { status: BuildIntegrityStatus.Unofficial, label: 'Unofficial' },
    { status: BuildIntegrityStatus.Modified, label: 'Modified' },
  ])('shows $label status and a non-dismissible alert notification', ({ status, label }) => {
    renderDetails({ ...baseLicense, buildIntegrity: status });

    expect(screen.getByText('Build')).not.toBeNull();
    expect(screen.getByText(label)).not.toBeNull();
    const termsLink = screen.getByRole('link', { name: 'View terms' });
    expect(termsLink.getAttribute('href')).toBe('https://logto.io/terms/self-hosted');
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('hides build integrity UI when status is absent or dev features are disabled', () => {
    renderDetails(baseLicense);
    expect(screen.queryByText('Build')).toBeNull();

    mockEnv({ isDevFeaturesEnabled: false });
    renderDetails({ ...baseLicense, buildIntegrity: BuildIntegrityStatus.Unofficial });
    expect(screen.queryByText('Build')).toBeNull();
    expect(screen.queryByRole('link', { name: 'View terms' })).toBeNull();
  });
});
