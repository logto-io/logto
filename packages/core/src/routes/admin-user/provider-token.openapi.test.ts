import Koa from 'koa';
import request from 'supertest';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

afterEach(resetDevFeaturesEnabled);

it.each([false, true])(
  'documents provider token retrieval only when enabled (%s)',
  async (enabled) => {
    setDevFeaturesEnabled(enabled);
    const router = createRouters(new MockTenant())[3];
    if (!router) {
      throw new Error('Missing public documentation router');
    }
    const response = await request(new Koa().use(router.routes()).callback()).get(
      '/.well-known/management.openapi.json'
    );
    expect(response.status).toBe(200);
    const serialized = JSON.stringify(response.body);
    const retrieval = '/api/users/{userId}/social-connectors/{connectorId}/access-token';
    expect(Boolean(response.body.paths[retrieval]?.get)).toBe(enabled);
    expect(response.body.paths[retrieval]?.post).toBeUndefined();
    if (enabled) {
      expect(response.body.paths[retrieval].get.requestBody).toBeUndefined();
      expect(response.body.paths[retrieval].get.responses).not.toHaveProperty('409');
      expect(
        response.body.paths[retrieval].get.responses['200'].content['application/json'].schema
          .required
      ).toContain('identity_id');
    }
    const account = await request(new Koa().use(router.routes()).callback())
      .get('/.well-known/user.openapi.json')
      .expect(200);
    const social = '/api/my-account/identities/{target}/access-token';
    const sso = '/api/my-account/sso-identities/{connectorId}/access-token';
    for (const [path, method] of [
      [social, 'get'],
      [social, 'put'],
      [sso, 'get'],
    ] as const) {
      expect(
        account.body.paths[path][method].responses['200'].content['application/json'].schema
          .properties.identity_id !== undefined
      ).toBe(enabled);
      expect(
        account.body.paths[path][method].responses['200'].content['application/json'].schema
          .required
      ).toEqual(
        enabled
          ? expect.arrayContaining(['identity_id'])
          : expect.not.arrayContaining(['identity_id'])
      );
    }
    const collection = '/api/applications/{applicationId}/provider-token-grants';
    expect(response.body.paths[collection]?.get !== undefined).toBe(enabled);
    expect(response.body.paths[collection + '/{connectorId}']?.put !== undefined).toBe(enabled);
    expect(response.body.paths[collection + '/{connectorId}']?.delete !== undefined).toBe(enabled);
    expect(serialized).not.toContain('providerTokenConnectorIds');
  }
);
