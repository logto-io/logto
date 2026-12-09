import { BuildIntegrityStatus } from '@logto/schemas';

import {
  buildIntegrityBannerDismissDuration,
  buildIntegrityDescriptionPhraseKeys,
  buildIntegrityStatusPhraseKeys,
  parseBuildIntegrityBannerDismissedUntil,
  shouldShowBuildIntegrityBanner,
} from './build-integrity-banner';

describe('shouldShowBuildIntegrityBanner', () => {
  const now = 1_000_000;
  const base = {
    isCloud: false,
    isDevFeaturesEnabled: true,
    hasLicense: true,
    buildIntegrity: BuildIntegrityStatus.Unofficial,
    isOnLicensePage: false,
    now,
  } as const;

  it.each([BuildIntegrityStatus.Unofficial, BuildIntegrityStatus.Modified])(
    'shows for %s build on a licensed self-hosted deployment',
    (buildIntegrity) => {
      expect(shouldShowBuildIntegrityBanner({ ...base, buildIntegrity })).toBe(true);
    }
  );

  it.each([
    { name: 'Cloud', overrides: { isCloud: true } },
    { name: 'dev features disabled', overrides: { isDevFeaturesEnabled: false } },
    { name: 'unlicensed deployment', overrides: { hasLicense: false } },
    { name: 'official build', overrides: { buildIntegrity: BuildIntegrityStatus.Official } },
    { name: 'absent status', overrides: { buildIntegrity: undefined } },
    { name: 'License page', overrides: { isOnLicensePage: true } },
  ])('does not show on $name', ({ overrides }) => {
    expect(shouldShowBuildIntegrityBanner({ ...base, ...overrides })).toBe(false);
  });

  it('stays hidden before the dismissal expires', () => {
    expect(shouldShowBuildIntegrityBanner({ ...base, dismissedUntil: now + 1 })).toBe(false);
  });

  it('shows again once the dismissal expires', () => {
    expect(shouldShowBuildIntegrityBanner({ ...base, dismissedUntil: now })).toBe(true);
  });
});

describe('parseBuildIntegrityBannerDismissedUntil', () => {
  it('reads a stored timestamp', () => {
    expect(parseBuildIntegrityBannerDismissedUntil('1000')).toBe(1000);
  });

  it.each([undefined, null, '', 'abc', '0'])('treats %p as not dismissed', (value) => {
    expect(parseBuildIntegrityBannerDismissedUntil(value)).toBeUndefined();
  });
});

describe('buildIntegrityBannerDismissDuration', () => {
  it('is 30 days', () => {
    expect(buildIntegrityBannerDismissDuration).toBe(30 * 24 * 60 * 60 * 1000);
  });
});

describe('phrase key maps', () => {
  it('maps every BuildIntegrityStatus', () => {
    expect(buildIntegrityStatusPhraseKeys).toEqual({
      official: 'tenants.license.build_integrity_official',
      unofficial: 'tenants.license.build_integrity_unofficial',
      modified: 'tenants.license.build_integrity_modified',
    });
    expect(buildIntegrityDescriptionPhraseKeys).toEqual({
      unofficial: 'tenants.license.build_integrity_unofficial_description',
      modified: 'tenants.license.build_integrity_modified_description',
    });
  });
});
