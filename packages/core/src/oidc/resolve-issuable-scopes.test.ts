import { ReservedResource } from '@logto/core-kit';

import { type MockTenant } from '#src/test-utils/tenant.js';

import {
  resolveIssuableOrganizationScopes,
  resolveIssuableResourceScopes,
} from './resolve-issuable-scopes.js';
import {
  auditLogOrgScope,
  buildResourceScope,
  cimdClientId,
  cimdEnvSet,
  createMockGrant,
  createMocks,
  indicator,
  inviteMemberOrgScope,
  manageBillingOrgScope,
  orgApiReadScope,
  organizationId,
  personalReadScope,
  registeredClientId,
  userId,
} from './resolve-issuable-scopes.test-utils.js';

describe('resolveIssuableResourceScopes & resolveIssuableOrganizationScopes', () => {
  describe.each([
    { label: 'registered third-party app', clientId: registeredClientId, isCimd: false },
    { label: 'CIMD client', clientId: cimdClientId, isCimd: true },
  ])('$label', ({ clientId, isCimd }) => {
    const getEnvSet = (tenant: MockTenant) => (isCimd ? cimdEnvSet : tenant.envSet);

    describe('resolveIssuableResourceScopes', () => {
      it('resolves personal API scopes from personal global roles and personal config/ceiling only', async () => {
        const mocks = createMocks({
          personalRoleScopes: [personalReadScope, orgApiReadScope],
          enabledPersonalScopes: [personalReadScope],
          enabledOrgApiScopes: [orgApiReadScope],
        });

        const scopes = await resolveIssuableResourceScopes({
          envSet: getEnvSet(mocks.tenant),
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId,
          userId,
          indicator,
        });

        expect(scopes).toEqual(['global:read']);
        expect(mocks.findUserScopesForResourceIndicator).toHaveBeenCalledWith(userId, indicator);
        expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
        expect(mocks.getUserScopes).not.toHaveBeenCalled();
        expect(mocks.findConsent).not.toHaveBeenCalled();
        if (isCimd) {
          expect(mocks.findAllCimdResourceScopes).toHaveBeenCalledTimes(1);
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
        } else {
          expect(mocks.getApplicationUserConsentResourceScopes).toHaveBeenCalledWith(clientId);
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
        }
      });

      it('resolves organization API scopes from target organization roles and org resource config/ceiling only', async () => {
        const mocks = createMocks({
          orgApiRoleScopes: [
            buildResourceScope(orgApiReadScope.id, orgApiReadScope.name),
            buildResourceScope(personalReadScope.id, personalReadScope.name),
          ],
          enabledPersonalScopes: [personalReadScope],
          enabledOrgApiScopes: [orgApiReadScope],
        });

        const scopes = await resolveIssuableResourceScopes({
          envSet: getEnvSet(mocks.tenant),
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId,
          userId,
          indicator,
          organizationId,
        });

        expect(scopes).toEqual(['org:read']);
        expect(mocks.getUserResourceScopes).toHaveBeenCalledWith(userId, indicator, organizationId);
        expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
        expect(mocks.getUserScopes).not.toHaveBeenCalled();
        if (isCimd) {
          expect(mocks.findAllCimdOrganizationResourceScopes).toHaveBeenCalledTimes(1);
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findConsent).not.toHaveBeenCalled();
        } else {
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).toHaveBeenCalledWith(
            clientId
          );
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findConsent).toHaveBeenCalledWith(clientId, userId, organizationId);
        }
      });

      it.each([undefined, organizationId])(
        'returns [] without querying roles or config for ReservedResource.Organization (organizationId=%s)',
        async (orgId) => {
          const mocks = createMocks();

          const scopes = await resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId,
            indicator: ReservedResource.Organization,
            organizationId: orgId,
          });

          expect(scopes).toEqual([]);
          expect(mocks.findConsent).not.toHaveBeenCalled();
          expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
          expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getUserScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationScopes).not.toHaveBeenCalled();
        }
      );

      it.each([undefined, organizationId])(
        'returns [] without querying roles or config when userId is undefined (organizationId=%s)',
        async (orgId) => {
          const mocks = createMocks();

          const scopes = await resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId: undefined,
            indicator,
            organizationId: orgId,
          });

          expect(scopes).toEqual([]);
          expect(mocks.findConsent).not.toHaveBeenCalled();
          expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
          expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getUserScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
        }
      );
    });

    describe('resolveIssuableOrganizationScopes', () => {
      it('intersects live organization role scopes with config/ceiling and Grant[Org]', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope, auditLogOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope, manageBillingOrgScope],
        });
        const { grant, getResourceScope } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member audit:log',
        });

        const scopes = await resolveIssuableOrganizationScopes({
          envSet: getEnvSet(mocks.tenant),
          queries: mocks.tenant.queries,
          libraries: { applications: mocks.tenant.libraries.applications },
          clientId,
          userId,
          organizationId,
          grant,
        });

        expect(scopes).toEqual(['invite:member']);
        expect(mocks.getUserScopes).toHaveBeenCalledWith(organizationId, userId);
        expect(getResourceScope).toHaveBeenCalledWith(ReservedResource.Organization);
        if (isCimd) {
          expect(mocks.findAllCimdOrganizationScopes).toHaveBeenCalledTimes(1);
          expect(mocks.getApplicationUserConsentOrganizationScopes).not.toHaveBeenCalled();
          expect(mocks.findConsent).not.toHaveBeenCalled();
        } else {
          expect(mocks.getApplicationUserConsentOrganizationScopes).toHaveBeenCalledWith(clientId);
          expect(mocks.findAllCimdOrganizationScopes).not.toHaveBeenCalled();
          expect(mocks.findConsent).toHaveBeenCalledWith(clientId, userId, organizationId);
        }
      });

      it('issues all scopes present across roles, config/ceiling, and Grant[Org]', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope, manageBillingOrgScope],
        });
        const { grant } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member manage:billing',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
          })
        ).resolves.toEqual(['invite:member', 'manage:billing']);
      });

      it('drops scopes disabled in config/ceiling even when present in roles and Grant[Org]', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope],
        });
        const { grant } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member manage:billing',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
          })
        ).resolves.toEqual(['invite:member']);
      });

      it('returns [] when Grant[Org] is empty', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope],
        });
        const { grant, getResourceScope } = createMockGrant({
          [ReservedResource.Organization]: '',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
          })
        ).resolves.toEqual([]);
        expect(getResourceScope).toHaveBeenCalledWith(ReservedResource.Organization);
      });
    });
  });
});
