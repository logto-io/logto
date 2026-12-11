import { ReservedResource } from '@logto/core-kit';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import {
  resolveIssuableOrganizationScopes,
  resolveIssuableResourceScopes,
} from './resolve-issuable-scopes.js';
import {
  createMockGrant,
  createMocks,
  indicator,
  inviteMemberOrgScope,
  manageBillingOrgScope,
  orgApiReadScope,
  orgApiWriteScope,
  organizationId,
  otherOrganizationId,
  registeredClientId,
  userId,
} from './resolve-issuable-scopes.test-utils.js';

describe('per-organization consent filtering (registered third-party app)', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  describe('resolveIssuableResourceScopes', () => {
    it('isolates resource scopes across organizations and returns [] for missing indicator or {}', async () => {
      const mocks = createMocks({
        consentByOrganization: {
          [organizationId]: {
            resourceScopes: { [indicator]: [orgApiReadScope.name, orgApiWriteScope.name] },
            organizationScopes: [inviteMemberOrgScope.name],
          },
          [otherOrganizationId]: {
            resourceScopes: { [indicator]: [orgApiReadScope.name] },
            organizationScopes: [inviteMemberOrgScope.name],
          },
          org_other_indicator: {
            resourceScopes: { 'https://api.other.com': [orgApiReadScope.name] },
            organizationScopes: [],
          },
          org_empty: {
            resourceScopes: {},
            organizationScopes: [],
          },
        },
      });

      const resolveForOrg = async (targetOrgId: string) =>
        resolveIssuableResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId: registeredClientId,
          userId,
          indicator,
          organizationId: targetOrgId,
        });

      await expect(resolveForOrg(organizationId)).resolves.toEqual(['org:read', 'org:write']);
      await expect(resolveForOrg(otherOrganizationId)).resolves.toEqual(['org:read']);
      await expect(resolveForOrg('org_other_indicator')).resolves.toEqual([]);
      await expect(resolveForOrg('org_empty')).resolves.toEqual([]);
    });

    it('preserves role and app-config narrowing for legacy (null, null) records', async () => {
      const mocks = createMocks({
        enabledOrgApiScopes: [orgApiReadScope],
        consent: { resourceScopes: null, organizationScopes: null },
      });

      await expect(
        resolveIssuableResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId: registeredClientId,
          userId,
          indicator,
          organizationId,
        })
      ).resolves.toEqual(['org:read']);
    });

    it('fails closed to [] when the consent record is missing', async () => {
      const mocks = createMocks({ consent: null });

      await expect(
        resolveIssuableResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId: registeredClientId,
          userId,
          indicator,
          organizationId,
        })
      ).resolves.toEqual([]);
    });

    it('skips per-org consent filtering for personal API tokens or when dev features are disabled', async () => {
      const mocks = createMocks({
        consent: { resourceScopes: {}, organizationScopes: [] },
      });

      await expect(
        resolveIssuableResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId: registeredClientId,
          userId,
          indicator,
        })
      ).resolves.toEqual(['global:read', 'global:write']);

      setDevFeaturesEnabled(false);
      await expect(
        resolveIssuableResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId: registeredClientId,
          userId,
          indicator,
          organizationId,
        })
      ).resolves.toEqual(['org:read', 'org:write']);

      expect(mocks.findConsent).not.toHaveBeenCalled();
    });
  });

  describe('resolveIssuableOrganizationScopes', () => {
    const { grant } = createMockGrant({
      [ReservedResource.Organization]: 'invite:member manage:billing',
    });

    it('isolates organization scopes across organizations sharing one Grant and returns [] for []', async () => {
      const mocks = createMocks({
        consentByOrganization: {
          [organizationId]: {
            resourceScopes: {},
            organizationScopes: [inviteMemberOrgScope.name, manageBillingOrgScope.name],
          },
          [otherOrganizationId]: {
            resourceScopes: {},
            organizationScopes: [inviteMemberOrgScope.name],
          },
          org_empty: {
            resourceScopes: {},
            organizationScopes: [],
          },
        },
      });

      const resolveForOrg = async (targetOrgId: string) =>
        resolveIssuableOrganizationScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: { applications: mocks.tenant.libraries.applications },
          clientId: registeredClientId,
          userId,
          organizationId: targetOrgId,
          grant,
        });

      await expect(resolveForOrg(organizationId)).resolves.toEqual([
        'invite:member',
        'manage:billing',
      ]);
      await expect(resolveForOrg(otherOrganizationId)).resolves.toEqual(['invite:member']);
      await expect(resolveForOrg('org_empty')).resolves.toEqual([]);
    });

    it('preserves role, app-config, and Grant[Org] narrowing for legacy (null, null) records', async () => {
      const mocks = createMocks({
        enabledOrgScopes: [inviteMemberOrgScope],
        consent: { resourceScopes: null, organizationScopes: null },
      });

      await expect(
        resolveIssuableOrganizationScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: { applications: mocks.tenant.libraries.applications },
          clientId: registeredClientId,
          userId,
          organizationId,
          grant,
        })
      ).resolves.toEqual(['invite:member']);
    });

    it('fails closed to [] when the consent record is missing', async () => {
      const mocks = createMocks({ consent: null });

      await expect(
        resolveIssuableOrganizationScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: { applications: mocks.tenant.libraries.applications },
          clientId: registeredClientId,
          userId,
          organizationId,
          grant,
        })
      ).resolves.toEqual([]);
    });

    it('skips per-org consent filtering when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const mocks = createMocks({
        consent: { resourceScopes: {}, organizationScopes: [] },
      });

      await expect(
        resolveIssuableOrganizationScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: { applications: mocks.tenant.libraries.applications },
          clientId: registeredClientId,
          userId,
          organizationId,
          grant,
        })
      ).resolves.toEqual(['invite:member', 'manage:billing']);
      expect(mocks.findConsent).not.toHaveBeenCalled();
    });
  });
});
