import { ReservedResource, UserScope } from '@logto/core-kit';

import { createOidcContext } from '#src/test-utils/oidc-provider.js';

import {
  clearLegacyRejectedScopesFromGrant,
  getHealableLegacyRejectedResourceScopes,
  getLegacyRejectedResourceScopesForRequest,
  mergeResourceScopeRecords,
  type GrantWithRejected,
} from './legacy-grant-rejection.js';

const apiA = 'https://api.a.example.com';
const apiB = 'https://api.b.example.com';

describe('legacy-grant-rejection', () => {
  describe('getHealableLegacyRejectedResourceScopes', () => {
    it('returns empty object when grant, rejected resources, resourceServers, or requestedScopes are missing', () => {
      expect(
        getHealableLegacyRejectedResourceScopes({
          grant: undefined,
          requestedScopes: new Set(['read']),
          resourceServers: { [apiA]: { scope: 'read' } },
        })
      ).toEqual({});

      expect(
        getHealableLegacyRejectedResourceScopes({
          grant: {},
          requestedScopes: new Set(['read']),
          resourceServers: { [apiA]: { scope: 'read' } },
        })
      ).toEqual({});

      expect(
        getHealableLegacyRejectedResourceScopes({
          grant: { rejected: { resources: { [apiA]: 'read' } } },
          requestedScopes: new Set(),
          resourceServers: { [apiA]: { scope: 'read' } },
        })
      ).toEqual({});

      expect(
        getHealableLegacyRejectedResourceScopes({
          grant: { rejected: { resources: { [apiA]: 'read' } } },
          requestedScopes: new Set(['read']),
          resourceServers: undefined,
        })
      ).toEqual({});
    });

    it('detects rejected scopes intersecting requested and candidate scopes while ignoring disabled or unrequested scopes', () => {
      const grant: GrantWithRejected = {
        rejected: {
          resources: {
            [apiA]: 'read   write disabled:scope unrequested:scope write',
            [apiB]: 'billing:write',
            [ReservedResource.Organization]: 'org:write org:disabled',
          },
        },
      };

      const result = getHealableLegacyRejectedResourceScopes({
        grant,
        requestedScopes: new Set([
          'read',
          'write',
          'disabled:scope',
          'billing:write',
          'org:write',
          'org:disabled',
        ]),
        resourceServers: {
          // Supports both `scopes` Set (runtime oidc-provider ResourceServer) and `scope` string.
          [apiA]: { scopes: new Set(['read', 'write']) },
          // `billing:write` was disabled on the app -> not in candidate scopes -> never loops!
          [apiB]: { scope: 'billing:read' },
          [ReservedResource.Organization]: { scope: 'org:read org:write' },
        },
      });

      expect(result).toEqual({
        [apiA]: ['read', 'write'],
        [ReservedResource.Organization]: ['org:write'],
      });
    });

    it('ignores rejected resources that are not in the current request resourceServers', () => {
      const grant: GrantWithRejected = {
        rejected: {
          resources: {
            [apiA]: 'read',
            [apiB]: 'billing:read',
          },
        },
      };

      expect(
        getHealableLegacyRejectedResourceScopes({
          grant,
          requestedScopes: new Set(['read', 'billing:read']),
          resourceServers: { [apiA]: { scope: 'read' } },
        })
      ).toEqual({ [apiA]: ['read'] });
    });
  });

  describe('getLegacyRejectedResourceScopesForRequest', () => {
    it('extracts rejected scopes filtered to requested scopes and resource indicators', () => {
      const grant: GrantWithRejected = {
        rejected: {
          resources: {
            [apiA]: 'read write other',
            [apiB]: 'billing:read',
          },
        },
      };

      expect(
        getLegacyRejectedResourceScopesForRequest({
          grant,
          requestedScopes: new Set(['write', 'billing:read']),
          requestedResourceIndicators: new Set([apiA]),
        })
      ).toEqual({
        [apiA]: ['write'],
      });
    });

    it('returns empty object when grant has no rejected resources or inputs are empty', () => {
      expect(
        getLegacyRejectedResourceScopesForRequest({
          grant: undefined,
          requestedScopes: new Set(['read']),
          requestedResourceIndicators: new Set([apiA]),
        })
      ).toEqual({});

      expect(
        getLegacyRejectedResourceScopesForRequest({
          grant: { rejected: { resources: { [apiA]: 'read' } } },
          requestedScopes: new Set(['read']),
          requestedResourceIndicators: new Set(),
        })
      ).toEqual({});
    });
  });

  describe('mergeResourceScopeRecords', () => {
    it('merges and deduplicates scopes without mutating inputs and drops empty entries', () => {
      const base = { [apiA]: ['read'], [apiB]: [] };
      const extra = { [apiA]: ['read', 'write'], [ReservedResource.Organization]: ['org:write'] };

      expect(mergeResourceScopeRecords(base, extra)).toEqual({
        [apiA]: ['read', 'write'],
        [ReservedResource.Organization]: ['org:write'],
      });
      expect(base).toEqual({ [apiA]: ['read'], [apiB]: [] });
    });
  });

  describe('clearLegacyRejectedScopesFromGrant', () => {
    it('is a no-op when grant.rejected is undefined and does not create an empty rejected container', () => {
      const grant: GrantWithRejected = {};
      clearLegacyRejectedScopesFromGrant(grant, {
        oidcScopes: [UserScope.Profile],
        resourceScopes: { [apiA]: ['read'] },
      });

      expect(grant.rejected).toBeUndefined();
      expect('rejected' in grant).toBe(false);
    });

    it('removes confirmed resource scopes while preserving unconfirmed rejected scopes', () => {
      const grant: GrantWithRejected = {
        rejected: {
          resources: {
            [apiA]: 'read write delete',
            [apiB]: 'billing:read',
          },
        },
      };

      clearLegacyRejectedScopesFromGrant(grant, {
        resourceScopes: {
          [apiA]: ['read', 'write'],
        },
      });

      expect(grant.rejected).toEqual({
        resources: {
          [apiA]: 'delete',
          [apiB]: 'billing:read',
        },
      });
    });

    it('cleans up empty resource entries, empty resources map, and empty grant.rejected', () => {
      const grant: GrantWithRejected = {
        rejected: {
          resources: {
            [apiA]: 'read write',
            [apiB]: '   ',
          },
        },
      };

      clearLegacyRejectedScopesFromGrant(grant, {
        resourceScopes: {
          [apiA]: ['read', 'write'],
        },
      });

      expect(grant.rejected).toBeUndefined();
      expect('rejected' in grant).toBe(false);
    });

    it('clears confirmed OIDC scopes while preserving unrelated rejected claims', () => {
      const grantWithClaims: GrantWithRejected = {
        rejected: {
          openid: {
            scope: `${UserScope.Profile} ${UserScope.Email}`,
            claims: ['custom_claim'],
          },
        },
      };

      clearLegacyRejectedScopesFromGrant(grantWithClaims, {
        oidcScopes: [UserScope.Profile, UserScope.Email],
      });

      expect(grantWithClaims.rejected).toEqual({
        openid: {
          claims: ['custom_claim'],
        },
      });

      const grantWithoutClaims: GrantWithRejected = {
        rejected: {
          openid: {
            scope: UserScope.Profile,
          },
        },
      };

      clearLegacyRejectedScopesFromGrant(grantWithoutClaims, {
        oidcScopes: [UserScope.Profile],
      });

      expect(grantWithoutClaims.rejected).toBeUndefined();
    });

    it('heals a real oidc-provider Grant instance so getResourceScope returns previously rejected scopes', () => {
      const { provider } = createOidcContext().oidc;
      const grant = new provider.Grant({ accountId: 'user-1', clientId: 'client-1' });
      grant.addResourceScope(apiA, 'read');
      grant.rejectResourceScope(apiA, 'write');

      expect(grant.getResourceScope(apiA)).toBe('read');

      grant.addResourceScope(apiA, 'write');
      clearLegacyRejectedScopesFromGrant(grant, {
        resourceScopes: { [apiA]: ['write'] },
      });

      expect(grant.rejected).toBeUndefined();
      expect(grant.getResourceScope(apiA)).toBe('read write');
    });
  });
});
