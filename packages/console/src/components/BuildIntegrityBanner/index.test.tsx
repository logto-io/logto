import resources from '@logto/phrases';
import { BuildIntegrityStatus, LicenseEnv, ReservedPlanId, ossDefaultQuota } from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { useContext, useMemo } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { storageKeys } from '@/consts';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';
import { type License } from '@/types/license';

import BuildIntegrityBanner from '.';
import { buildIntegrityBannerDismissDuration } from './build-integrity-banner';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));

const license: License = {
  plan: ReservedPlanId.SelfHostedPro,
  env: LicenseEnv.Production,
  quota: { ...ossDefaultQuota, hideLogtoBranding: true, samlApplicationsLimit: null },
  expiresAt: '2027-01-01T00:00:00.000Z',
  installedAt: '2026-09-01T00:00:00.000Z',
  lastRefreshedAt: '2026-10-01T00:00:00.000Z',
  graceEndsAt: '2026-10-31T00:00:00.000Z',
  buildIntegrity: BuildIntegrityStatus.Unofficial,
};

function Preview({
  installedLicense,
  path = '/console/applications',
}: {
  readonly installedLicense?: License;
  readonly path?: string;
}) {
  const defaults = useContext(SubscriptionDataContext);
  const value = useMemo(
    () => ({ ...defaults, license: installedLicense }),
    [defaults, installedLicense]
  );

  return (
    <SubscriptionDataContext.Provider value={value}>
      <MemoryRouter initialEntries={[path]}>
        <BuildIntegrityBanner />
        <Routes>
          <Route path="/console/tenant-settings/license" element={<div>License page</div>} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </SubscriptionDataContext.Provider>
  );
}

const unofficialCopy =
  'This deployment is not running an official Logto release build. Self-hosted plans are designed for official releases, and Logto Support may be unable to help with issues caused by modified code. Tampering with license verification is not permitted under the Self-hosted Subscription Terms.';
const modifiedCopy =
  'Some files in this Logto release build have been modified. Self-hosted plans are designed for official releases, and Logto Support may be unable to help with issues caused by modified code. Tampering with license verification is not permitted under the Self-hosted Subscription Terms.';

describe('BuildIntegrityBanner', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    resetMockEnv();
    mockEnv({ isDevFeaturesEnabled: true });
    localStorage.clear();
    jest.useFakeTimers().setSystemTime(new Date('2026-10-09T00:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the unofficial notice with a link to the self-hosted terms', () => {
    render(<Preview installedLicense={license} />);

    expect(screen.getByText(unofficialCopy)).not.toBeNull();
    const termsLink = screen.getByRole('link', { name: 'View terms' });
    expect(termsLink.getAttribute('href')).toBe('https://logto.io/terms/self-hosted');
    expect(termsLink.getAttribute('target')).toBe('_blank');
  });

  it('shows the modified notice when covered files were modified', () => {
    render(
      <Preview installedLicense={{ ...license, buildIntegrity: BuildIntegrityStatus.Modified }} />
    );

    expect(screen.getByText(modifiedCopy)).not.toBeNull();
  });

  it.each([
    {
      name: 'official build',
      installedLicense: { ...license, buildIntegrity: BuildIntegrityStatus.Official },
    },
    { name: 'absent status', installedLicense: { ...license, buildIntegrity: undefined } },
    { name: 'unlicensed deployment', installedLicense: undefined },
  ])('renders nothing for $name', ({ installedLicense }) => {
    const { container } = render(<Preview installedLicense={installedLicense} />);
    expect(container.textContent).toBe('');
  });

  it('renders nothing when dev features are disabled or on Cloud', () => {
    mockEnv({ isDevFeaturesEnabled: false });
    const { container: devOffContainer } = render(<Preview installedLicense={license} />);
    expect(devOffContainer.textContent).toBe('');

    mockEnv({ isDevFeaturesEnabled: true, isCloud: true });
    const { container: cloudContainer } = render(<Preview installedLicense={license} />);
    expect(cloudContainer.textContent).toBe('');
  });

  it('hides on the License page to avoid duplicate notices', () => {
    render(<Preview installedLicense={license} path="/console/tenant-settings/license" />);

    expect(screen.getByText('License page')).not.toBeNull();
    expect(screen.queryByText(unofficialCopy)).toBeNull();
  });

  it('dismisses the banner for 30 days', () => {
    const { container } = render(<Preview installedLicense={license} />);
    expect(screen.getByText(unofficialCopy)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByText(unofficialCopy)).toBeNull();
    expect(localStorage.getItem(storageKeys.buildIntegrityBannerDismissedUntil)).toBe(
      String(Date.now() + buildIntegrityBannerDismissDuration)
    );
    expect(container.textContent).toBe('');
  });
});
