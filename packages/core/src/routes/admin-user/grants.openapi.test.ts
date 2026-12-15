import Koa from 'koa';
import request from 'supertest';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

afterEach(resetDevFeaturesEnabled);

it.each([false, true])('documents application consents only when enabled (%s)', async (enabled) => {
  setDevFeaturesEnabled(enabled);
  const router = createRouters(new MockTenant())[3];
  if (!router) {
    throw new Error('Missing public documentation router');
  }

  const api = request(new Koa().use(router.routes()).callback());
  const [management, account] = await Promise.all([
    api.get('/.well-known/management.openapi.json').expect(200),
    api.get('/.well-known/user.openapi.json').expect(200),
  ]);

  for (const [response, path] of [
    [management, '/api/users/{userId}/grants'],
    [account, '/api/my-account/grants'],
  ] as const) {
    const responseSchema: unknown =
      response.body.paths[path].get.responses['200'].content['application/json'].schema;
    expect(responseSchema).toMatchObject({
      required: ['grants'],
      properties: { grants: { type: 'array' } },
    });
    if (enabled) {
      expect(responseSchema).toMatchObject({
        properties: {
          applicationConsents: {
            type: 'array',
            items: {
              properties: { application: { type: 'object' }, organizations: { type: 'array' } },
            },
          },
        },
      });
    } else {
      expect(responseSchema).not.toHaveProperty('properties.applicationConsents');
    }
  }
});
