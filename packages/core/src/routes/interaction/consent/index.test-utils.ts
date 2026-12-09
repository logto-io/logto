import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import {
  ApplicationType,
  defaultTenantId,
  type Application,
  type ApplicationUserConsentOrganization,
  type OrganizationScope,
  type Resource,
  type Scope,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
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

export const thirdPartyApp = buildApp('third-party-app', 'Partner App', true);
export const firstPartyApp = buildApp('first-party-app', 'First Party App', false);
export const apiResource = buildResource(
  'resource-1',
  'Projects API',
  'https://api.projects.example.com'
);
const extraApiResource = buildResource(
  'resource-2',
  'Billing API',
  'https://api.billing.example.com'
);
export const orgApiReadScope = buildScope('scope-org-api-read', apiResource.id, 'org_api:read');
export const orgApiWriteScope = buildScope('scope-org-api-write', apiResource.id, 'org_api:write');
const extraBillingScope = buildScope('scope-billing-read', extraApiResource.id, 'billing:read');
export const orgReadScope = buildOrgScope('org-scope-1', 'org:read');
export const orgWriteScope = buildOrgScope('org-scope-2', 'org:write');
export const orgA = { id: 'org-a', name: 'Org A' } as const;
export const orgB = { id: 'org-b', name: 'Org B' } as const;

export type SetupConsentRouteOptions = {
  isDevFeaturesEnabled?: boolean;
  app?: Application;
  cimdClientId?: string;
  interactionParams?: Record<string, unknown>;
  consentRows?: Record<string, Nullable<ApplicationUserConsentOrganization>>;
  memberOrgIds?: string[];
};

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
    consentRows = {},
    memberOrgIds = [orgA.id, orgB.id],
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
      prompt: { name: 'consent', reasons: ['consent_required'], details: {} },
      result: undefined,
    };

    const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails));
    const memberSet = new Set(memberOrgIds);

    const tenant = new MockTenant(
      provider,
      {
        applications: { findApplicationById: jest.fn().mockResolvedValue(app) },
      },
      undefined,
      {
        applicationAccessControl: { assertUserHasApplicationAccess: jest.fn(noopAsync) },
        applications: {
          getApplicationUserConsentOrganizationScopes: jest
            .fn()
            .mockResolvedValue([orgReadScope, orgWriteScope]),
          getApplicationUserConsentOrganizationResourceScopes: jest.fn().mockResolvedValue([
            { resource: apiResource, scopes: [orgApiReadScope, orgApiWriteScope] },
            { resource: extraApiResource, scopes: [extraBillingScope] },
          ]),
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
      },
      applications: { userConsentOrganizations },
    } = tenant.queries;

    const spies = {
      organizationMembershipExists: jest
        .spyOn(orgUsers, 'exists')
        .mockImplementation(async ({ organizationId }) => memberSet.has(organizationId)),
      getUserResourceScopes: jest.spyOn(orgUsersRoles, 'getUserResourceScopes'),
      findConsent: jest
        .spyOn(userConsentOrganizations, 'findConsent')
        .mockImplementation(
          async (_applicationId, _userId, organizationId) => consentRows[organizationId] ?? null
        ),
    };

    const koaApp = new Koa();
    koaApp.use(koaI18next());
    koaApp.use(koaErrorHandler());
    koaApp.use(koaOidcErrorHandler());
    const router = new Router<unknown, WithInteractionDetailsContext>();
    router.use(koaInteractionDetails(provider));
    routes(router, tenant);
    koaApp.use(router.routes()).use(router.allowedMethods());

    return { requester: request(koaApp.callback()), spies };
  };
