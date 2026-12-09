import { type AdminConsoleKey } from '@logto/phrases';
import { BuildIntegrityStatus } from '@logto/schemas';
import { conditional, type Nullable, type Optional } from '@silverhand/essentials';

type ShouldShowBuildIntegrityBannerOptions = {
  readonly isCloud: boolean;
  readonly isDevFeaturesEnabled: boolean;
  readonly hasLicense: boolean;
  readonly buildIntegrity?: BuildIntegrityStatus;
  readonly isOnLicensePage: boolean;
  readonly dismissedUntil?: number;
  readonly now: number;
};

/** How long dismissing the build integrity banner hides it. */
export const buildIntegrityBannerDismissDuration = 30 * 24 * 60 * 60 * 1000;

export const buildIntegrityStatusPhraseKeys: Readonly<
  Record<BuildIntegrityStatus, AdminConsoleKey>
> = Object.freeze({
  [BuildIntegrityStatus.Official]: 'tenants.license.build_integrity_official',
  [BuildIntegrityStatus.Unofficial]: 'tenants.license.build_integrity_unofficial',
  [BuildIntegrityStatus.Modified]: 'tenants.license.build_integrity_modified',
});

export const buildIntegrityDescriptionPhraseKeys: Readonly<
  Record<Exclude<BuildIntegrityStatus, BuildIntegrityStatus.Official>, AdminConsoleKey>
> = Object.freeze({
  [BuildIntegrityStatus.Unofficial]: 'tenants.license.build_integrity_unofficial_description',
  [BuildIntegrityStatus.Modified]: 'tenants.license.build_integrity_modified_description',
});

/** Read the local expiry of a dismissal; anything unparsable is treated as not dismissed. */
export const parseBuildIntegrityBannerDismissedUntil = (
  value?: Nullable<string>
): Optional<number> => {
  const parsed = Number(value);

  return conditional(Number.isFinite(parsed) && parsed);
};

/** Whether the build integrity banner belongs at the top of Console. */
export const shouldShowBuildIntegrityBanner = ({
  isCloud,
  isDevFeaturesEnabled,
  hasLicense,
  buildIntegrity,
  isOnLicensePage,
  dismissedUntil,
  now,
}: ShouldShowBuildIntegrityBannerOptions): boolean =>
  !isCloud &&
  isDevFeaturesEnabled &&
  hasLicense &&
  !isOnLicensePage &&
  (buildIntegrity === BuildIntegrityStatus.Unofficial ||
    buildIntegrity === BuildIntegrityStatus.Modified) &&
  (dismissedUntil === undefined || dismissedUntil <= now);
