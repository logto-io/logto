import {
  clearLegacyRejectedScopesFromGrant,
  getHealableLegacyRejectedResourceScopes,
  getLegacyRejectedResourceScopesForRequest,
  mergeResourceScopeRecords,
} from './legacy-grant-rejection.js';

const apiA = 'https://a.example.com';
const apiB = 'https://b.example.com';

const buildGrant = (resources?: Record<string, string>, openidScope?: string) => ({
  rejected:
    (resources ?? openidScope)
      ? {
          ...(openidScope ? { openid: { scope: openidScope } } : {}),
          ...(resources ? { resources } : {}),
        }
      : undefined,
});

describe('getHealableLegacyRejectedResourceScopes', () => {
  it('returns only rejected scopes that are requested and still candidates of the resource server', () => {
    const grant = buildGrant({
      [apiA]: 'read write disabled unrequested',
      [apiB]: 'read',
      'https://not-requested.example.com': 'read',
    });

    expect(
      getHealableLegacyRejectedResourceScopes(
        grant,
        new Set(['read', 'write', 'disabled']),
        // `disabled` is no longer a candidate of `apiA`; `apiB` no longer offers anything.
        { [apiA]: { scope: 'read write unrequested' }, [apiB]: { scope: '' } }
      )
    ).toEqual({ [apiA]: ['read', 'write'] });
  });

  it('returns nothing when the Grant rejects nothing', () => {
    expect(
      getHealableLegacyRejectedResourceScopes(buildGrant(), new Set(['read']), {
        [apiA]: { scope: 'read' },
      })
    ).toEqual({});
  });
});

describe('getLegacyRejectedResourceScopesForRequest', () => {
  it('filters rejected scopes by the requested scopes and resource indicators', () => {
    const grant = buildGrant({ [apiA]: 'read write', [apiB]: 'read' });

    expect(getLegacyRejectedResourceScopesForRequest(grant, ['read'], new Set([apiA]))).toEqual({
      [apiA]: ['read'],
    });
    expect(getLegacyRejectedResourceScopesForRequest(grant, ['delete'], [apiA, apiB])).toEqual({});
  });
});

describe('mergeResourceScopeRecords', () => {
  it('merges and deduplicates without mutating either input', () => {
    const first = { [apiA]: ['read'] };
    const second = { [apiA]: ['read', 'write'], [apiB]: ['read'] };

    expect(mergeResourceScopeRecords(first, second)).toEqual({
      [apiA]: ['read', 'write'],
      [apiB]: ['read'],
    });
    expect(first).toEqual({ [apiA]: ['read'] });
    expect(second).toEqual({ [apiA]: ['read', 'write'], [apiB]: ['read'] });
  });
});

describe('clearLegacyRejectedScopesFromGrant', () => {
  it('removes granted scopes and keeps the rest of the rejection', () => {
    const grant = buildGrant({ [apiA]: 'read write', [apiB]: 'read' }, 'email');

    clearLegacyRejectedScopesFromGrant(grant, { [apiA]: ['read'], [apiB]: ['read'] });

    expect(grant.rejected).toEqual({
      openid: { scope: 'email' },
      resources: { [apiA]: 'write' },
    });
  });

  it('drops the whole rejection once every rejected scope is granted', () => {
    const grant = buildGrant({ [apiA]: 'read write' });

    clearLegacyRejectedScopesFromGrant(grant, { [apiA]: ['write', 'read'] });

    expect(grant.rejected).toBeUndefined();
  });

  it('keeps an OIDC-only rejection without a resources container', () => {
    const grant = buildGrant({ [apiA]: 'read' }, 'email');

    clearLegacyRejectedScopesFromGrant(grant, { [apiA]: ['read'] });

    expect(grant.rejected).toEqual({ openid: { scope: 'email' }, resources: undefined });
  });

  it('leaves a Grant without rejected resources untouched', () => {
    const grant = buildGrant(undefined, 'email');
    const { rejected } = grant;

    clearLegacyRejectedScopesFromGrant(grant, { [apiA]: ['read'] });

    expect(grant.rejected).toBe(rejected);
  });
});
