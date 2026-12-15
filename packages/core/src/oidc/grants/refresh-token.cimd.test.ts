import { ReservedResource, UserScope } from '@logto/core-kit';
import { defaultTenantId } from '@logto/schemas';
import { errors } from 'oidc-provider';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { getProviderConfiguration } from '#src/oidc/oidc-provider-internals.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createOidcContext } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { buildHandler } from './refresh-token.js';
import {
  accountId,
  assertUserHasApplicationAccess,
  createAccessDeniedError,
  createReservedOrgResourceRefreshContext,
  grantId,
  stubAccount,
  stubGrant,
  stubOrganizationMfa,
  stubRefreshToken,
  validOidcContext,
  type Client,
  type Grant,
} from './refresh-token.test-utils.js';

const { jest } = import.meta;

const cimdClientId = 'https://client.example.com/metadata.json';

/**
 * The gate reads only `oidc.cimdEnabled` from the tenant env set; the jest environment keeps
 * the dev-features and SSRF-protection static flags on already.
 */
class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);

const cimdClient: Client = {
  clientId: cimdClientId,
  grantTypeAllowed: jest.fn().mockResolvedValue(true),
  clientAuthMethod: 'none',
  metadata: jest.fn(() => ({ client_id: cimdClientId })),
} as unknown as Client;

const buildCimdHandler = (tenant: MockTenant, envSet: EnvSet = cimdEnvSet) =>
  buildHandler(envSet, tenant.queries, {
    applicationAccessControl: { assertUserHasApplicationAccess },
    applications: tenant.libraries.applications,
  });

const createCimdPreparedContext = (
  params = validOidcContext.params,
  grantOverrides?: Partial<Grant> & Record<string, unknown>
) => {
  const ctx = createOidcContext({
    ...validOidcContext,
    params,
    entities: { ...validOidcContext.entities, Client: cimdClient },
    client: cimdClient,
  });
  stubRefreshToken(ctx, { clientId: cimdClientId });
  stubGrant(ctx, { clientId: cimdClientId, ...grantOverrides });
  stubAccount(ctx);
  return ctx;
};

beforeAll(() => {
  // `oidc-provider` will warn for dev interactions
  Sinon.stub(console, 'warn');
});

afterAll(() => {
  Sinon.restore();
});

describe('refresh token grant for CIMD clients', () => {
  afterEach(() => {
    assertUserHasApplicationAccess.mockClear();
  });

  it.each([
    {
      reason: 'the resource was not granted',
      params: { resource: 'https://other.example.com' },
      reachesLookup: false,
      error: errors.InvalidTarget,
    },
    {
      reason: 'the resource server is no longer available',
      params: { resource: 'https://mcp.example.com' },
      reachesLookup: true,
      error: errors.InvalidTarget,
    },
    {
      reason: 'authorization details are malformed',
      params: { authorization_details: 'invalid JSON' },
      reachesLookup: false,
      error: errors.InvalidRequest,
    },
  ])('should allow a corrected retry when $reason', async ({ params, reachesLookup, error }) => {
    const resource = 'https://mcp.example.com';
    const refreshParams = { refresh_token: 'original', resource };
    const ctx = createOidcContext({
      ...validOidcContext,
      client: cimdClient,
      entities: { ...validOidcContext.entities, Client: cimdClient },
      params: { ...refreshParams, ...params },
    });
    const { provider } = ctx.oidc;
    const config = getProviderConfiguration(provider);
    Sinon.stub(config, 'rotateRefreshToken').value(true);
    const rar = Sinon.stub(config.features.richAuthorizationRequests, 'enabled').value(true);
    const lookup = Sinon.stub(config.features.resourceIndicators, 'getResourceServerInfo').rejects(
      new errors.InvalidTarget()
    );
    const consume = jest.fn();
    const token = {
      clientId: cimdClientId,
      gty: 'authorization_code',
      resource,
      resourceIndicators: new Set([resource]),
      consume,
    };
    stubRefreshToken(ctx, token);
    stubGrant(ctx, { clientId: cimdClientId });
    stubAccount(ctx);
    const save = Sinon.stub(provider.RefreshToken.prototype, 'save').resolves('rotated');
    Sinon.stub(provider.AccessToken.prototype, 'save').resolves('access_token');
    const handler = buildCimdHandler(new MockTenant());

    await expect(handler(ctx)).rejects.toThrow(error);
    expect(lookup.called).toBe(reachesLookup);
    expect(consume).not.toHaveBeenCalled();
    expect(save.called).toBe(false);

    rar.restore();
    lookup.resolves({ scope: 'foo' });
    const retry = createOidcContext({ ...ctx.oidc, params: refreshParams });
    await handler(retry);
    expect(consume).toHaveBeenCalledTimes(1);
    expect(save.calledOnce).toBe(true);
    expect(retry.body).toMatchObject({ refresh_token: 'rotated' });
  });

  it('should skip the application access check without an organization_id', async () => {
    const ctx = createCimdPreparedContext({
      ...validOidcContext.params,
      organization_id: undefined,
    });
    const tenant = new MockTenant();

    const findApplicationById = Sinon.stub(tenant.queries.applications, 'findApplicationById');

    await expect(buildCimdHandler(tenant)(ctx)).resolves.toBeUndefined();

    expect(assertUserHasApplicationAccess).not.toHaveBeenCalled();
    expect(findApplicationById.called).toBe(false);
  });

  it('should throw if the organization is not authorized on the grant', async () => {
    const ctx = createCimdPreparedContext();
    const tenant = new MockTenant();

    Sinon.stub(tenant.queries.organizations.relations.users, 'exists').resolves(true);
    const grantOrganizationExists = Sinon.stub(
      tenant.queries.cimd.grantOrganizations,
      'exists'
    ).resolves(false);
    const findApplicationById = Sinon.stub(tenant.queries.applications, 'findApplicationById');
    const userConsentOrganizationExists = Sinon.stub(
      tenant.queries.applications.userConsentOrganizations,
      'exists'
    );

    await expect(buildCimdHandler(tenant)(ctx)).rejects.toMatchError(
      createAccessDeniedError('organization access is not granted to the application', 403)
    );

    // The check keys on the grant behind the refresh token, off the application relations.
    expect(grantOrganizationExists.calledOnceWith(grantId, 'some_org_id')).toBe(true);
    expect(findApplicationById.called).toBe(false);
    expect(userConsentOrganizationExists.called).toBe(false);
  });

  it('should bound the organization token scopes by the grant record and the tenant ceiling', async () => {
    // The Grant recorded only `foo` under the organization resource.
    const ctx = createCimdPreparedContext(validOidcContext.params, {
      getResourceScope: jest.fn().mockReturnValue('foo'),
    });
    const tenant = new MockTenant();

    Sinon.stub(tenant.queries.organizations.relations.users, 'exists').resolves(true);
    Sinon.stub(tenant.queries.cimd.grantOrganizations, 'exists').resolves(true);
    const findConsent = Sinon.stub(
      tenant.queries.applications.userConsentOrganizations,
      'findConsent'
    );
    Sinon.stub(tenant.queries.organizations.relations.usersRoles, 'getUserScopes').resolves([
      { tenantId: 'default', id: 'foo', name: 'foo', description: 'foo' },
      { tenantId: 'default', id: 'bar', name: 'bar', description: 'bar' },
      { tenantId: 'default', id: 'baz', name: 'baz', description: 'baz' },
    ]);
    // `foo` and `bar` sit inside the tenant-wide organization-scope ceiling.
    Sinon.stub(tenant.queries.cimd.organizationScopes, 'findAll').resolves([
      { tenantId: 'default', id: 'foo', name: 'foo', description: 'foo' },
      { tenantId: 'default', id: 'bar', name: 'bar', description: 'bar' },
    ]);
    stubOrganizationMfa(tenant);

    const entityStub = Sinon.stub(ctx.oidc, 'entity');
    await expect(buildCimdHandler(tenant)(ctx)).resolves.toBeUndefined();

    expect(findConsent.called).toBe(false);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- `entity()` args are typed `unknown`; the assertions below narrow them
    const [key, value] = entityStub.lastCall.args;
    expect(key).toBe('AccessToken');
    expect(value).toMatchObject({
      accountId,
      clientId: cimdClientId,
      grantId,
      // Requested `foo bar` ∩ role scopes ∩ ceiling (`foo bar`) ∩ grant record (`foo`):
      // `bar` survives the ceiling but was never granted under the organization resource.
      scope: 'foo',
      aud: 'urn:logto:organization:some_org_id',
    });
  });

  it('should keep the application access check for a url client id when CIMD is not effectively enabled', async () => {
    const ctx = createCimdPreparedContext();
    const tenant = new MockTenant();
    assertUserHasApplicationAccess.mockRejectedValueOnce(new RequestError('oidc.access_denied'));

    await expect(buildCimdHandler(tenant, tenant.envSet)(ctx)).rejects.toThrow(errors.AccessDenied);
    expect(assertUserHasApplicationAccess).toHaveBeenCalled();
  });

  it.each([
    {
      label: 'OAuth-only implicit fallback (omitted openid, no resource param)',
      params: { refresh_token: 'some_refresh_token' },
    },
    {
      label: 'explicit resource=ReservedResource.Organization with organization_id',
      params: {
        refresh_token: 'some_refresh_token',
        organization_id: 'some_org_id',
        resource: ReservedResource.Organization,
      },
    },
  ])('Case 4: should issue empty scope without throwing on $label', async ({ params }) => {
    const tenant = new MockTenant();
    Sinon.stub(tenant.queries.organizations.relations.users, 'exists').resolves(true);
    Sinon.stub(tenant.queries.cimd.grantOrganizations, 'exists').resolves(true);
    stubOrganizationMfa(tenant);

    const ctx = createReservedOrgResourceRefreshContext({
      tenant,
      envSet: cimdEnvSet,
      client: cimdClient,
      refreshTokenScopes: [UserScope.Organizations, 'foo'],
      params,
    });

    const entityStub = Sinon.stub(ctx.oidc, 'entity');
    await expect(buildCimdHandler(tenant)(ctx)).resolves.toBeUndefined();

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- `entity()` args are typed `unknown`; the assertions below narrow them
    const [key, value] = entityStub.lastCall.args;
    expect(key).toBe('AccessToken');
    expect(value).toMatchObject({
      clientId: cimdClientId,
      scope: '',
    });
  });
});
