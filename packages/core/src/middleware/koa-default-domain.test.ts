import {
  getManagementApiResourceIndicator,
  getMapiProxyClientId,
  readOnlyAccessHeader,
  TenantTag,
} from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import Koa from 'koa';
import Sinon from 'sinon';
import request from 'supertest';

import { RedisCache } from '#src/caches/index.js';
import { EnvSet } from '#src/env-set/index.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';

const { jest } = import.meta;
const { mockEsmWithActual, mockEsmDefault } = createMockUtils(jest);
const issuer = 'https://admin.logto.test/oidc';
const { publicKey, privateKey } = await generateKeyPair('ES256');
const key = await exportJWK(publicKey);
await mockEsmWithActual('./koa-auth/utils.js', () => ({
  getAdminTenantTokenValidationSet: jest.fn().mockResolvedValue({ issuer: [issuer], keys: [key] }),
}));

await mockEsmWithActual('#src/tenants/utils.js', () => ({
  getTenantDatabaseDsn: async () => 'postgres://mock.db.url',
}));
const initOidc = () => createMockProvider();
mockEsmDefault('#src/oidc/init.js', () => initOidc);

const { default: Tenant } = await import('#src/tenants/Tenant.js');
const path = '/api/domains/default/config';

const setup = async (enabled = false, customDomain?: string) => {
  const tenant = await Tenant.create({
    id: 'mock_id',
    customDomain,
    redisCache: new RedisCache(),
    withDefaultTenant: jest.fn(),
  });
  const getDefaultDomainConfig = jest
    .spyOn(tenant.libraries.domains, 'getDefaultDomainConfig')
    .mockResolvedValue({ isDefaultDomainEnabled: enabled });
  const updateDefaultDomainConfig = jest
    .spyOn(tenant.libraries.domains, 'updateDefaultDomainConfig')
    .mockResolvedValue();
  jest.spyOn(tenant.queries.tenants, 'findTenantMetadataById').mockResolvedValue({
    id: tenant.id,
    tag: TenantTag.Production,
    isSuspended: false,
  });
  const app = new Koa().use(tenant.run);
  return {
    client: request(app.callback()),
    getDefaultDomainConfig,
    updateDefaultDomainConfig,
  };
};

const managementClientId = getMapiProxyClientId('mock_id');
const token = async (clientId = managementClientId, tenantId = 'mock_id', tokenIssuer = issuer) =>
  new SignJWT({ client_id: clientId, scope: 'all' })
    .setProtectedHeader({ alg: 'ES256' })
    .setSubject(clientId)
    .setIssuer(tokenIssuer)
    .setAudience(getManagementApiResourceIndicator(tenantId))
    .setExpirationTime('1h')
    .sign(privateKey);

beforeEach(() => {
  Sinon.stub(EnvSet, 'values').value({
    ...EnvSet.values,
    isCloud: true,
    isPathBasedMultiTenancy: false,
    isDevFeaturesEnabled: true,
    statusApiKey: 'test-probe',
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  Sinon.restore();
});

it('blocks public tenant requests and accepts the status API key only on the status route', async () => {
  const { client } = await setup();
  await client.get('/device').expect(403);
  await client.get('/sign-in').expect(403).expect('Cache-Control', 'no-store');
  await client.post('/oidc/token').expect(403);
  await client.get('/.well-known/oauth-authorization-server').expect(403);
  await client.get('/api/my-account').expect(403);
  await client.get('/api/status').set('logto-status-api-key', 'invalid').expect(403);
  await client.get('/oidc/jwks').set('logto-status-api-key', 'test-probe').expect(403);
  await client
    .get('/api/status')
    .set('logto-status-api-key', 'test-probe')
    .expect(204)
    .expect('logto-tenant-id', 'mock_id');
});

it('allows the tenant management client to read and restore the default domain', async () => {
  const { client, updateDefaultDomainConfig } = await setup();
  const authorization = `Bearer ${await token()}`;
  await client
    .get(path)
    .set('Authorization', authorization)
    .expect('Cache-Control', 'private, no-store')
    .expect(200, { isDefaultDomainEnabled: false });
  await client
    .put(path)
    .set('Authorization', authorization)
    .send({ isDefaultDomainEnabled: true })
    .expect(200);
  expect(updateDefaultDomainConfig).toHaveBeenCalledWith({ isDefaultDomainEnabled: true });
});

it('enforces read-only access when the management client requests a restore', async () => {
  const { client, updateDefaultDomainConfig } = await setup();
  await client
    .put(path)
    .auth(await token(), { type: 'bearer' })
    .set(readOnlyAccessHeader, 'true')
    .send({ isDefaultDomainEnabled: true })
    .expect(403);
  expect(updateDefaultDomainConfig).not.toHaveBeenCalled();
});

it('uses normal tenant routing for the verified management client', async () => {
  const { client } = await setup();
  const authorization = `Bearer ${await token()}`;
  await client.get('/api/status').set('Authorization', authorization).expect(204);
  await client
    .get('/device')
    .set('Authorization', authorization)
    .expect(302)
    .expect('Cache-Control', 'private, no-store');
});

it('only allows the tenant management client to fetch discovery on the disabled host', async () => {
  const { client } = await setup();
  const discovery = '/oidc/.well-known/openid-configuration';
  const authorization = `Bearer ${await token()}`;
  await client.get(discovery).expect(403);
  await client
    .get(discovery)
    .auth(await token('other'), { type: 'bearer' })
    .expect(403);
  const response = await client
    .get(discovery)
    .set('Authorization', authorization)
    .expect(200)
    .expect('Cache-Control', 'private, no-store');
  expect(response.body).toMatchObject({ issuer: 'https://logto.test' });
});

it('rejects missing, invalid and unrelated management credentials', async () => {
  const { client } = await setup();
  await client.get(path).expect(403);
  await client.get(path).auth('invalid', { type: 'bearer' }).expect(403);
  await client
    .get(path)
    .auth(await token('other'), { type: 'bearer' })
    .expect(403);
  await client
    .get(path)
    .auth(await token(managementClientId, 'other'), { type: 'bearer' })
    .expect(403);
  await client
    .get(path)
    .auth(await token(managementClientId, 'mock_id', 'https://other.test'), { type: 'bearer' })
    .expect(403);
});

it('does not restrict enabled or custom hosts', async () => {
  const enabled = await setup(true);
  await enabled.client.get('/api/status').expect(204);
  await enabled.client.get('/device').expect(302);
  const { client, getDefaultDomainConfig } = await setup(false, 'https://login.example.com');
  await client.get('/api/status').expect(204);
  await client.get('/device').expect(302);
  expect(getDefaultDomainConfig).not.toHaveBeenCalled();
});
