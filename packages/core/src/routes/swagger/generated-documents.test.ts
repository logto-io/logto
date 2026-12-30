import { adminTenantId } from '@logto/schemas';
import Koa from 'koa';
import { OpenAPIV3 } from 'openapi-types';
import Sinon from 'sinon';
import request from 'supertest';

import { EnvSet } from '#src/env-set/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

import { devFeatureSchemaExtension, devFeatureTag } from './utils/general.js';

type Flags = { isCloud: boolean; isDevFeaturesEnabled: boolean };

const getDocuments = async (flags: Flags, tenant = new MockTenant()) => {
  // Use the full router so the generator can validate supplements and operation IDs.
  const stub = Sinon.stub(EnvSet, 'values').value({
    ...EnvSet.values,
    ...flags,
    isUnitTest: false,
    isIntegrationTest: true,
  });

  try {
    const anonymous = createRouters(tenant)[3];
    if (!anonymous) {
      throw new Error('Missing documentation router');
    }
    const client = request(new Koa().use(anonymous.routes()).callback());
    const get = async (path: string) => {
      const response = await client.get(path).expect(200);
      return response.body as OpenAPIV3.Document;
    };
    const management = await get('/.well-known/management.openapi.json');
    const account = await get('/.well-known/user.openapi.json');
    const experience = await get('/.well-known/experience.openapi.json');
    const swagger = await get('/swagger.json');
    return { management, account, experience, swagger };
  } finally {
    stub.restore();
  }
};

const publicDocuments = await getDocuments({ isCloud: false, isDevFeaturesEnabled: false });
const fullDocuments = await getDocuments({ isCloud: true, isDevFeaturesEnabled: true });

// A whole supplement can be gated without tagging individual operations.
// Compare only explicitly tagged operations across configurations.
const checkGatedOperations = (
  full: OpenAPIV3.Document,
  actual: OpenAPIV3.Document,
  flags: Flags
) => {
  for (const [path, item] of Object.entries(full.paths)) {
    for (const method of Object.values(OpenAPIV3.HttpMethods)) {
      const operation = item?.[method];
      const cloudOnly = operation?.tags?.includes('Cloud only');
      const devOnly = operation?.tags?.includes(devFeatureTag);
      if (!cloudOnly && !devOnly) {
        continue;
      }

      const enabled = (!cloudOnly || flags.isCloud) && (!devOnly || flags.isDevFeaturesEnabled);
      const published = actual.paths[path]?.[method];
      if (enabled) {
        expect(published).toBeDefined();
        expect(published?.operationId).toBe(operation?.operationId);
      } else {
        expect(published).toBeUndefined();
      }
    }
  }
};

describe('OpenAPI feature gates', () => {
  it.each([
    { isCloud: false, isDevFeaturesEnabled: false },
    { isCloud: false, isDevFeaturesEnabled: true },
    { isCloud: true, isDevFeaturesEnabled: false },
  ])('publishes only operations allowed by %j', async (flags) => {
    const actual =
      flags.isCloud || flags.isDevFeaturesEnabled ? await getDocuments(flags) : publicDocuments;
    for (const api of ['management', 'account', 'experience', 'swagger'] as const) {
      checkGatedOperations(fullDocuments[api], actual[api], flags);
      expect(JSON.stringify(actual[api])).not.toContain(devFeatureSchemaExtension);
    }
  });

  it('strips internal markers even when all features are enabled', () => {
    for (const document of Object.values(fullDocuments)) {
      expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
    }
  });

  it('documents default domain controls only for eligible tenants', async () => {
    const admin = new MockTenant();
    const id = Sinon.stub(admin, 'id').value(adminTenantId);
    try {
      const adminDocuments = await getDocuments(
        { isCloud: true, isDevFeaturesEnabled: true },
        admin
      );
      for (const api of ['management', 'swagger'] as const) {
        const configPath = '/api/domains/default/config';
        const config = fullDocuments[api].paths[configPath];
        expect(config?.get?.operationId).toBe('GetDefaultDomainConfig');
        expect(config?.put?.operationId).toBe('UpdateDefaultDomainConfig');
        const path = '/api/domains/{id}';
        expect(fullDocuments[api].paths[path]?.delete?.responses).toHaveProperty('422');
        for (const documents of [publicDocuments, adminDocuments]) {
          expect(documents[api].paths[configPath]).toBeUndefined();
          const responses = documents[api].paths[path]?.delete?.responses;
          expect(responses).toHaveProperty('204');
          expect(responses).not.toHaveProperty('422');
        }
      }
    } finally {
      id.restore();
    }
  });

  it('marks retained user operations as Cloud only', () => {
    const { paths } = fullDocuments.management;
    for (const operation of [
      paths['/api/dev-retained-users']?.get,
      paths['/api/dev-retained-users']?.post,
      paths['/api/dev-retained-users/{userId}']?.delete,
    ]) {
      expect(operation?.tags).toContain('Cloud only');
      expect(operation?.tags).not.toContain(devFeatureTag);
    }
  });

  it('gates the Account API path parameters used for consent revocation', () => {
    for (const name of ['applicationId', 'organizationId']) {
      expect(fullDocuments.account.components?.parameters?.[name]).toMatchObject({
        name,
        in: 'path',
        required: true,
      });
      expect(publicDocuments.account.components?.parameters?.[name]).toBeUndefined();
    }
  });

  it.each([
    ['account', '/api/my-account/grants'],
    ['management', '/api/users/{userId}/grants'],
  ] as const)('gates application consents without hiding grants in %s', (api, path) => {
    const properties = 'content.application/json.schema.properties';
    const published = publicDocuments[api].paths[path]?.get?.responses[200];
    const full = fullDocuments[api].paths[path]?.get?.responses[200];

    expect(published).toHaveProperty(`${properties}.grants`);
    expect(published).not.toHaveProperty(`${properties}.applicationConsents`);
    expect(full).toHaveProperty(`${properties}.grants`);
    expect(full).toHaveProperty(`${properties}.applicationConsents`);
  });
});
