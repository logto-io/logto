import Koa from 'koa';
import { type OpenAPIV3 } from 'openapi-types';
import Sinon from 'sinon';
import request from 'supertest';

import { EnvSet } from '#src/env-set/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

afterEach(() => {
  Sinon.restore();
});

const getPhoneCountryCodeAllowlistSchema = (document: OpenAPIV3.Document, path: string) => {
  const response = document.paths[path]?.get?.responses['200'];

  if (!response || '$ref' in response) {
    return;
  }

  const schema = response.content?.['application/json']?.schema;

  if (!schema || '$ref' in schema) {
    return;
  }

  return schema.properties?.phoneCountryCodeAllowlist;
};

it.each([true, false])(
  'gates the phone country code allowlist in well-known OpenAPI (enabled: %s)',
  async (enabled) => {
    Sinon.stub(EnvSet, 'values').value({ ...EnvSet.values, isDevFeaturesEnabled: enabled });
    const routers = createRouters(new MockTenant());
    const anonymous = routers[3];

    if (!anonymous) {
      throw new Error('Missing anonymous router');
    }

    const response = await request(new Koa().use(anonymous.routes()).callback())
      .get('/.well-known/management.openapi.json')
      .expect(200);
    const document = response.body as OpenAPIV3.Document;

    for (const path of ['/api/.well-known/sign-in-exp', '/api/.well-known/experience']) {
      const property = getPhoneCountryCodeAllowlistSchema(document, path);

      if (enabled) {
        expect(property).toMatchObject({ type: 'array', items: { type: 'string' } });
        expect(property).not.toHaveProperty('x-logto-dev-feature');
      } else {
        expect(property).toBeUndefined();
      }
    }
  }
);
