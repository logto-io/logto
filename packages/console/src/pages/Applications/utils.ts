import { ApplicationType } from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
import type { mutate as swrMutate } from 'swr';

import { formatSearchKeyword } from '@/utils/url';

export const applicationsEndpoint = 'api/applications';

export const invalidateBrandedApplicationLists = async (
  mutate: typeof swrMutate,
  isThirdParty: boolean
) =>
  // Clear unmounted pages too, so a quick return cannot reload a removed image from SWR's cache.
  mutate(
    (key) => {
      if (typeof key !== 'string' || !key.startsWith(`${applicationsEndpoint}?`)) {
        return false;
      }

      const parameters = new URLSearchParams(key.split('?')[1]);
      return (
        parameters.get('includeBranding') === 'true' &&
        parameters.get('isThirdParty') === String(isThirdParty)
      );
    },
    undefined,
    { revalidate: true }
  );

type ApplicationTab = {
  readonly isCloud: boolean;
  readonly isThirdPartyTab: boolean;
};

export const getApplicationTypes = ({ isCloud, isThirdPartyTab }: ApplicationTab) => {
  const oidcTypes = [ApplicationType.Native, ApplicationType.SPA, ApplicationType.Traditional];

  if (isThirdPartyTab) {
    return oidcTypes;
  }

  return [
    ...oidcTypes,
    ApplicationType.MachineToMachine,
    ...(isCloud ? [ApplicationType.Protected] : []),
    ApplicationType.SAML,
  ];
};

// A filtered tab always starts on page one, even if its type is unavailable on the target tab.
export const getApplicationTabParameters = ({
  page,
  keyword,
  type,
  ...tab
}: ApplicationTab & { page: number; keyword: string; type?: ApplicationType }): Record<
  string,
  string
> => {
  if (!keyword && !type) {
    return page > 1 ? { page: String(page) } : {};
  }

  return {
    ...(keyword && { keyword }),
    ...(type && getApplicationTypes(tab).includes(type) && { type }),
  };
};

export const getApplicationFilters = (keyword: string, type: string, types: ApplicationType[]) => {
  const applicationType = types.find((value) => value === type);

  return {
    ...(keyword.trim() && { search: formatSearchKeyword(keyword.trim()) }),
    ...(applicationType && { types: applicationType }),
  };
};

type ShouldListDynamicAppOptions = {
  readonly isThirdPartyTab: boolean;
  readonly isDynamicAppEnabled: boolean;
  readonly page: number;
};

/**
 * The dynamic app is a tenant-level feature switch listed among third-party applications. It has
 * no application record to paginate, so it is pinned to the first page of that tab only.
 */
export const shouldListDynamicApp = ({
  isThirdPartyTab,
  isDynamicAppEnabled,
  page,
}: ShouldListDynamicAppOptions) => isThirdPartyTab && isDynamicAppEnabled && page === 1;

type IsSamlAppLimitReachedOptions = {
  readonly isCloud: boolean;
  /** The SAML application cap, `null` when unlimited. */
  readonly samlAppLimit: Nullable<number>;
  readonly samlAppTotalCount?: number;
};

/**
 * Whether a self-hosted deployment has reached its SAML application cap: the OSS default, or the
 * limit its installed license grants. Cloud has its own quota notices.
 */
export const isSamlAppLimitReached = ({
  isCloud,
  samlAppLimit,
  samlAppTotalCount,
}: IsSamlAppLimitReachedOptions) =>
  !isCloud &&
  samlAppLimit !== null &&
  typeof samlAppTotalCount === 'number' &&
  samlAppTotalCount >= samlAppLimit;

type ShouldShowSamlAppLimitNoticeOptions = IsSamlAppLimitReachedOptions & {
  readonly isThirdPartyTab: boolean;
};

export const shouldShowSamlAppLimitNotice = ({
  isThirdPartyTab,
  ...options
}: ShouldShowSamlAppLimitNoticeOptions) => !isThirdPartyTab && isSamlAppLimitReached(options);
