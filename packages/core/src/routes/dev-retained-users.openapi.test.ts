import Koa from 'koa';
import { type OpenAPIV3 } from 'openapi-types';
import Sinon from 'sinon';
import request from 'supertest';

import { EnvSet } from '#src/env-set/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from './init.js';
import { normalizePath } from './swagger/utils/general.js';

afterEach(() => {
  Sinon.restore();
});

it.each([
  { isCloud: false, isDevFeaturesEnabled: true },
  { isCloud: true, isDevFeaturesEnabled: false },
  { isCloud: true, isDevFeaturesEnabled: true },
])('gates retained user routes and OpenAPI together (%j)', async (flags) => {
  Sinon.stub(EnvSet, 'values').value({ ...EnvSet.values, ...flags });
  const routers = createRouters(new MockTenant());
  const management = routers[2];
  const anonymous = routers[3];
  if (!management || !anonymous) {
    throw new Error('Missing Management API or documentation router');
  }

  const path = '/dev-retained-users';
  const response = await request(new Koa().use(anonymous.routes()).callback())
    .get('/.well-known/management.openapi.json')
    .expect(200);
  const { paths } = response.body as OpenAPIV3.Document;
  const enabled = flags.isCloud && flags.isDevFeaturesEnabled;

  for (const [method, route] of [
    ['get', path],
    ['post', path],
    ['delete', `${path}/:userId`],
  ] as const) {
    expect(
      management.stack.some(
        (layer) => layer.path === route && layer.methods.includes(method.toUpperCase())
      )
    ).toBe(enabled);
    const operation = paths[normalizePath(route)]?.[method];
    if (enabled) {
      expect(operation?.tags).toEqual(['Users', 'Cloud only', 'Dev feature']);
    } else {
      expect(operation).toBeUndefined();
    }
  }
});
