import Koa from 'koa';
import request from 'supertest';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

afterEach(resetDevFeaturesEnabled);

it('documents provider token access with dev features disabled', async () => {
  setDevFeaturesEnabled(false);
  const router = createRouters(new MockTenant())[3];
  if (!router) {
    throw new Error('Missing public documentation router');
  }
  const client = request(new Koa().use(router.routes()).callback());
  const management = await client.get('/.well-known/management.openapi.json').expect(200);
  const collection = '/api/applications/{applicationId}/provider-token-grants';
  expect(management.body.paths[collection].get).toBeDefined();
  expect(management.body.paths[collection + '/{connectorId}'].put).toBeDefined();
  expect(management.body.paths[collection + '/{connectorId}'].delete).toBeDefined();
  expect(JSON.stringify(management.body)).not.toContain('providerTokenConnectorIds');

  const retrieval = '/api/users/{userId}/social-connectors/{connectorId}/access-token';
  expect(management.body.paths[retrieval].post).toBeUndefined();
  expect(management.body.paths[retrieval].get.requestBody).toBeUndefined();
  expect(management.body.paths[retrieval].get.responses).not.toHaveProperty('409');

  const account = await client.get('/.well-known/user.openapi.json').expect(200);
  const social = '/api/my-account/identities/{target}/access-token';
  const sso = '/api/my-account/sso-identities/{connectorId}/access-token';
  for (const [response, path, method] of [
    [management, retrieval, 'get'],
    [account, social, 'get'],
    [account, social, 'put'],
    [account, sso, 'get'],
  ] as const) {
    expect(
      response.body.paths[path][method].responses['200'].content['application/json'].schema
        .properties.identity_id
    ).toMatchObject({ type: 'string' });
    expect(
      response.body.paths[path][method].responses['200'].content['application/json'].schema.required
    ).toContain('identity_id');
  }
});
