import { ApplicationType, ossDefaultQuota } from '@logto/schemas';

import {
  getApplicationFilters,
  getApplicationTypes,
  getApplicationTabParameters,
  shouldListDynamicApp,
  shouldShowSamlAppLimitNotice,
} from './utils';

const ossSamlApplicationsLimit = ossDefaultQuota.samlApplicationsLimit;
const belowSamlLimit = ossSamlApplicationsLimit - 1;

describe('getApplicationTypes', () => {
  it.each([true, false])('only lists OIDC types for third-party apps (cloud: %s)', (isCloud) => {
    expect(getApplicationTypes({ isCloud, isThirdPartyTab: true })).toEqual([
      ApplicationType.Native,
      ApplicationType.SPA,
      ApplicationType.Traditional,
    ]);
  });

  it('only includes protected apps on Cloud and keeps M2M and SAML on OSS', () => {
    const oss = getApplicationTypes({ isCloud: false, isThirdPartyTab: false });
    expect(oss).not.toContain(ApplicationType.Protected);
    expect(oss).toEqual(
      expect.arrayContaining([ApplicationType.MachineToMachine, ApplicationType.SAML])
    );
    expect(getApplicationTypes({ isCloud: true, isThirdPartyTab: false })).toContain(
      ApplicationType.Protected
    );
  });
});

describe('getApplicationTabParameters', () => {
  const target = { isThirdPartyTab: true, isCloud: true, page: 5, keyword: '' };

  it('restores the previous page only when switching without filters', () => {
    expect(getApplicationTabParameters(target)).toEqual({ page: '5' });
    expect(
      getApplicationTabParameters({ ...target, type: ApplicationType.MachineToMachine })
    ).toEqual({});
  });

  it('preserves the keyword and only compatible types on the destination tab', () => {
    const keyword = 'client';
    expect(getApplicationTabParameters({ ...target, keyword, type: ApplicationType.SAML })).toEqual(
      { keyword }
    );
    expect(getApplicationTabParameters({ ...target, keyword, type: ApplicationType.SPA })).toEqual({
      keyword,
      type: ApplicationType.SPA,
    });
  });
});

describe('getApplicationFilters', () => {
  const types = getApplicationTypes({ isCloud: false, isThirdPartyTab: false });

  it('keeps the keyword when the requested type is unavailable', () => {
    const thirdParty = getApplicationTypes({ isCloud: true, isThirdPartyTab: true });
    expect(getApplicationFilters('demo', ApplicationType.MachineToMachine, thirdParty)).toEqual({
      search: '%demo%',
    });
    expect(getApplicationFilters('', ApplicationType.Protected, types)).toEqual({});
  });

  it('combines a partial search with an application type', () => {
    expect(getApplicationFilters('  client-42 ', ApplicationType.MachineToMachine, types)).toEqual({
      search: '%client-42%',
      types: ApplicationType.MachineToMachine,
    });
  });

  it('ignores blank searches and invalid types from the URL', () => {
    expect(getApplicationFilters(' ', 'unknown', types)).toEqual({});
    expect(getApplicationFilters('demo', '', types)).toEqual({ search: '%demo%' });
    expect(getApplicationFilters('', ApplicationType.Native, types)).toEqual({
      types: ApplicationType.Native,
    });
  });
});

describe('shouldShowSamlAppLimitNotice', () => {
  it('returns true for OSS my apps when the SAML app limit is reached', () => {
    expect(
      shouldShowSamlAppLimitNotice({
        isCloud: false,
        isThirdPartyTab: false,
        samlAppLimit: ossSamlApplicationsLimit,
        samlAppTotalCount: ossSamlApplicationsLimit,
      })
    ).toBe(true);
  });

  it('returns false when the SAML app count is below the limit', () => {
    expect(
      shouldShowSamlAppLimitNotice({
        isCloud: false,
        isThirdPartyTab: false,
        samlAppLimit: ossSamlApplicationsLimit,
        samlAppTotalCount: belowSamlLimit,
      })
    ).toBe(false);
  });

  it('follows a limit granted by a license', () => {
    expect(
      shouldShowSamlAppLimitNotice({
        isCloud: false,
        isThirdPartyTab: false,
        samlAppLimit: 10,
        samlAppTotalCount: ossSamlApplicationsLimit,
      })
    ).toBe(false);
  });

  it('returns false when a license lifts the limit', () => {
    expect(
      shouldShowSamlAppLimitNotice({
        isCloud: false,
        isThirdPartyTab: false,
        samlAppLimit: null,
        samlAppTotalCount: 100,
      })
    ).toBe(false);
  });

  it('returns false on Cloud', () => {
    expect(
      shouldShowSamlAppLimitNotice({
        isCloud: true,
        isThirdPartyTab: false,
        samlAppLimit: ossSamlApplicationsLimit,
        samlAppTotalCount: ossSamlApplicationsLimit,
      })
    ).toBe(false);
  });

  it('returns false on the third-party apps tab', () => {
    expect(
      shouldShowSamlAppLimitNotice({
        isCloud: false,
        isThirdPartyTab: true,
        samlAppLimit: ossSamlApplicationsLimit,
        samlAppTotalCount: ossSamlApplicationsLimit,
      })
    ).toBe(false);
  });
});

describe('shouldListDynamicApp', () => {
  it('returns true on the first page of the third-party apps tab when enabled', () => {
    expect(
      shouldListDynamicApp({ isThirdPartyTab: true, isDynamicAppEnabled: true, page: 1 })
    ).toBe(true);
  });

  it('returns false when the dynamic app is disabled', () => {
    expect(
      shouldListDynamicApp({ isThirdPartyTab: true, isDynamicAppEnabled: false, page: 1 })
    ).toBe(false);
  });

  it('returns false on the my apps tab', () => {
    expect(
      shouldListDynamicApp({ isThirdPartyTab: false, isDynamicAppEnabled: true, page: 1 })
    ).toBe(false);
  });

  it('returns false beyond the first page', () => {
    expect(
      shouldListDynamicApp({ isThirdPartyTab: true, isDynamicAppEnabled: true, page: 2 })
    ).toBe(false);
  });
});
