import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import {
  ApplicationType,
  defaultTenantId,
  type Application,
  type ApplicationUserConsentOrganization,
  type Organization,
  type OrganizationScope,
  type Resource,
  type Scope,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
import { createMockQueryResult } from '@silverhand/slonik';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import { mockApplication, mockResource, mockUser } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import koaInteractionDetails, {
  type WithInteractionDetailsContext,
} from '#src/middleware/koa-interaction-details.js';
import koaOidcErrorHandler from '#src/middleware/koa-oidc-error-handler.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type consentRoutes from './index.js';

const { jest } = import.meta;

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

const buildApp = (id: string, name: string, isThirdParty: boolean): Application => ({
  ...mockApplication,
  id,
  name,
  type: ApplicationType.Traditional,
  isThirdParty,
});
const buildResource = (id: string, name: string, indicator: string): Resource => ({
  ...mockResource,
  id,
  name,
  indicator,
});
const buildScope = (id: string, resourceId: string, name: string): Scope => ({
  tenantId: defaultTenantId,
  id,
  resourceId,
  name,
  description: `${name} description`,
  createdAt: 0,
});
const buildOrgScope = (id: string, name: string): OrganizationScope => ({
  tenantId: defaultTenantId,
  id,
  name,
  description: `${name} description`,
});
const makeOrganization = (id: string, name: string): Organization => ({
  tenantId: defaultTenantId,
  id,
  name,
  description: null,
  customData: {},
  isMfaRequired: false,
  isTrustedDeviceAllowed: true,
  color: {},
  branding: {},
  customCss: null,
  createdAt: 0,
});

export const thirdPartyApp = buildApp('third-party-app', 'Partner App', true);
export const firstPartyApp = buildApp('first-party-app', 'First Party App', false);
export const apiResource = buildResource(
  'resource-1',
  'Projects API',
  'https://api.projects.example.com'
);
export const extraApiResource = buildResource(
  'resource-2',
  'Billing API',
  'https://api.billing.example.com'
);
export const personalScope = buildScope('scope-personal', apiResource.id, 'personal:read');
export const orgApiReadScope = buildScope('scope-org-api-read', apiResource.id, 'org_api:read');
export const orgApiWriteScope = buildScope('scope-org-api-write', apiResource.id, 'org_api:write');
export const extraBillingScope = buildScope(
  'scope-billing-read',
  extraApiResource.id,
  'billing:read'
);
export const orgReadScope = buildOrgScope('org-scope-1', 'org:read');
export const orgWriteScope = buildOrgScope('org-scope-2', 'org:write');
export const orgA = makeOrganization('org-a', 'Org A');
export const orgB = makeOrganization('org-b', 'Org B');
export const orgC = makeOrganization('org-c', 'Org C');

const makeCimdTable = <T>(rows: T[]) => ({
  insert: jest.fn(),
  findAll: jest.fn().mockResolvedValue(rows),
  delete: jest.fn(),
});

export type SetupConsentRouteOptions = {
  isDevFeaturesEnabled?: boolean;
  app?: Application;
  cimdClientId?: string;
  interactionParams?: Record<string, unknown>;
  promptDetails?: Record<string, unknown>;
  userOrganizations?: Array<{ id: string; name: string }>;
  consentRows?: Record<string, Nullable<ApplicationUserConsentOrganization>>;
  memberOrgIds?: string[];
  /** Seeds the interaction's session Grant with legacy `Grant.rejected` resource scopes. */
  grantRejectedResources?: Record<string, string>;
};

const emptyQueryResult = createMockQueryResult([]);

const noopAsync = async () => {
  // No-op stub for unit tests
};

export const createConsentRouteTestSetup =
  (routes: typeof consentRoutes) =>
  ({
    isDevFeaturesEnabled = true,
    app = thirdPartyApp,
    cimdClientId,
    interactionParams = {},
    promptDetails = {},
    userOrganizations = [orgA, orgB].map(({ id, name }) => ({ id, name })),
    consentRows = {},
    memberOrgIds = userOrganizations.map(({ id }) => id),
    grantRejectedResources,
  }: SetupConsentRouteOptions = {}) => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', isDevFeaturesEnabled);

    const clientId = cimdClientId ?? app.id;
    const defaultScope = `${ReservedScope.OpenId} ${ReservedScope.OfflineAccess} ${UserScope.Organizations} ${orgReadScope.name} ${orgWriteScope.name} ${orgApiReadScope.name} ${orgApiWriteScope.name}`;
    const interactionDetails = {
      jti: 'interaction-jti',
      session: { accountId: mockUser.id, uid: 'session-uid' },
      params: {
        client_id: clientId,
        redirect_uri: 'https://client.example.com/callback',
        scope: defaultScope,
        resource: [ReservedResource.Organization, apiResource.indicator],
        ...interactionParams,
      },
      prompt: { name: 'consent', reasons: ['consent_required'], details: promptDetails },
      result: undefined,
      ...(grantRejectedResources ? { grantId: 'session-grant' } : {}),
    };

    const provider = createMockProvider(
      jest.fn().mockResolvedValue(interactionDetails),
      undefined,
      {
        find: jest.fn().mockResolvedValue({
          clientId,
          clientName: 'CIMD Client',
          scope: `${ReservedScope.OpenId} ${ReservedScope.OfflineAccess} ${UserScope.Profile} ${UserScope.Organizations}`,
          redirectUriAllowed: () => true,
        }),
      }
    );

    const findGrant = jest.spyOn(provider.Grant, 'find').mockImplementation(async (id) => {
      if (!grantRejectedResources || id !== 'session-grant') {
        return;
      }

      const grant = new provider.Grant({ accountId: mockUser.id, clientId });
      // eslint-disable-next-line @silverhand/fp/no-mutation -- seed the mock Grant's legacy rejection
      grant.rejected = { resources: grantRejectedResources };
      return grant;
    });

    const orgMap = new Map([orgA, orgB, orgC].map((org) => [org.id, org]));
    const memberSet = new Set(memberOrgIds);
    const scopesByName = new Map(
      [personalScope, orgApiReadScope, orgApiWriteScope, extraBillingScope].map((item) => [
        item.name,
        item,
      ])
    );
    const resourcesByIndicator = new Map(
      [apiResource, extraApiResource].map((item) => [item.indicator, item])
    );

    const tenant = new MockTenant(
      provider,
      {
        applications: { findApplicationById: jest.fn().mockResolvedValue(app) },
        applicationSignInExperiences: {
          safeFindSignInExperienceByApplicationId: jest.fn().mockResolvedValue(null),
        },
        users: { findUserById: jest.fn().mockResolvedValue(mockUser) },
        resources: {
          findResourceByIndicator: jest.fn(
            async (indicator: string) => resourcesByIndicator.get(indicator) ?? null
          ),
        },
        scopes: {
          findScopeByNameAndResourceId: jest.fn(
            async (name: string) => scopesByName.get(name) ?? null
          ),
        },
        cimd: {
          resourceScopes: makeCimdTable([personalScope]),
          organizationResourceScopes: makeCimdTable([orgApiReadScope]),
          organizationScopes: makeCimdTable([orgReadScope]),
        },
      },
      undefined,
      {
        applicationAccessControl: { assertUserHasApplicationAccess: jest.fn(noopAsync) },
        users: {
          findUserScopesForResourceIndicator: jest.fn().mockResolvedValue([personalScope]),
        },
        applications: {
          getApplicationUserConsentOrganizationScopes: jest
            .fn()
            .mockResolvedValue([orgReadScope, orgWriteScope]),
          getApplicationUserConsentResourceScopes: jest
            .fn()
            .mockResolvedValue([{ resource: apiResource, scopes: [personalScope] }]),
          getApplicationUserConsentOrganizationResourceScopes: jest.fn().mockResolvedValue([
            { resource: apiResource, scopes: [orgApiReadScope, orgApiWriteScope] },
            { resource: extraApiResource, scopes: [extraBillingScope] },
          ]),
          getApplicationEnabledOrganizationConsentScopes: jest.fn().mockResolvedValue({
            organizationScopes: [orgReadScope.name, orgWriteScope.name],
            resourceScopes: {
              [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
              [extraApiResource.indicator]: [extraBillingScope.name],
            },
          }),
          validateUserConsentOrganizationMembership: jest.fn(noopAsync),
        },
      }
    );

    if (cimdClientId) {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- inject CIMD-enabled envSet on mock tenant
      tenant.envSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);
    }

    const {
      organizations: {
        relations: { users: orgUsers, usersRoles: orgUsersRoles },
        scopes: orgScopes,
      },
      applications: { userConsentOrganizations, userConsentUsers },
    } = tenant.queries;
    jest.spyOn(orgScopes, 'findAll').mockResolvedValue([2, [orgReadScope, orgWriteScope]]);
    jest.spyOn(userConsentOrganizations, 'getEntities').mockImplementation(async () => [1, [orgA]]);

    const spies = {
      findGrant,
      getOrganizationIdsAndNamesByUserId: jest
        .spyOn(orgUsers, 'getOrganizationIdsAndNamesByUserId')
        .mockResolvedValue(userOrganizations),
      hasOrganizationsByUserId: jest
        .spyOn(orgUsers, 'hasOrganizationsByUserId')
        .mockResolvedValue(userOrganizations.length > 0),
      getOrganizationsByUserId: jest.spyOn(orgUsers, 'getOrganizationsByUserId').mockResolvedValue(
        userOrganizations.map(({ id, name }) => ({
          ...makeOrganization(id, name),
          organizationRoles: [],
        }))
      ),
      organizationMembershipExists: jest
        .spyOn(orgUsers, 'exists')
        .mockImplementation(async ({ organizationId }) => memberSet.has(organizationId)),
      findOrganizationById: jest
        .spyOn(tenant.queries.organizations, 'findById')
        .mockImplementation(async (id) => orgMap.get(id) ?? makeOrganization(id, id)),
      getUserResourceScopes: jest.spyOn(orgUsersRoles, 'getUserResourceScopes').mockResolvedValue([
        {
          id: orgApiReadScope.id,
          name: orgApiReadScope.name,
          resource: { id: apiResource.id, name: apiResource.name },
        },
      ]),
      findConsents: jest
        .spyOn(userConsentOrganizations, 'findConsents')
        .mockImplementation(async (_applicationId, _userId, organizationId) =>
          Object.values(consentRows).filter(
            (row): row is ApplicationUserConsentOrganization =>
              row !== null && (!organizationId || row.organizationId === organizationId)
          )
        ),
      upsertConsentedScopes: jest
        .spyOn(userConsentOrganizations, 'upsertConsentedScopes')
        .mockResolvedValue(),
      findUserConsent: jest.spyOn(userConsentUsers, 'findConsent').mockResolvedValue(null),
      upsertUserConsentedScopes: jest
        .spyOn(userConsentUsers, 'upsertConsentedScopes')
        .mockResolvedValue(),
      insertConsentOrganizations: jest
        .spyOn(userConsentOrganizations, 'insert')
        .mockResolvedValue(emptyQueryResult),
    };

    const koaApp = new Koa();
    koaApp.use(koaI18next());
    koaApp.use(koaErrorHandler());
    koaApp.use(koaOidcErrorHandler());
    const router = new Router<unknown, WithInteractionDetailsContext>();
    router.use(koaInteractionDetails(provider));
    routes(router, tenant);
    koaApp.use(router.routes()).use(router.allowedMethods());

    return { requester: request(koaApp.callback()), spies, libraries: tenant.libraries };
  };
