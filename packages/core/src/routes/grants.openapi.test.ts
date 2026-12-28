import Koa from 'koa';
import request from 'supertest';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from './init.js';

afterEach(resetDevFeaturesEnabled);

const getDocument = async (document: string, enabled: boolean) => {
  setDevFeaturesEnabled(enabled);
  const router = createRouters(new MockTenant())[3];
  if (!router) {
    throw new Error('Missing public documentation router');
  }

  return request(new Koa().use(router.routes()).callback())
    .get(`/.well-known/${document}.openapi.json`)
    .expect(200);
};

it.each([false, true])(
  'documents Account consent revocation only when enabled (%s)',
  async (enabled) => {
    const response = await getDocument('user', enabled);
    const application = '/api/my-account/applications/{applicationId}';
    const organization = `${application}/consent-organizations/{organizationId}`;

    if (enabled) {
      expect(response.body.paths).toMatchObject({
        [application]: { delete: { operationId: 'RevokeApplicationConsent' } },
        [organization]: { delete: { operationId: 'RevokeApplicationOrganizationConsent' } },
      });
      expect(response.body.components.parameters).toMatchObject({
        applicationId: { name: 'applicationId', in: 'path', required: true },
        organizationId: { name: 'organizationId', in: 'path', required: true },
      });
    } else {
      expect(response.body.paths).not.toHaveProperty(application);
      expect(response.body.paths).not.toHaveProperty(organization);
      expect(response.body.components.parameters).not.toHaveProperty('applicationId');
      expect(response.body.components.parameters).not.toHaveProperty('organizationId');
    }
  }
);

it.each([false, true])(
  'documents Management consent revocation only when enabled (%s)',
  async (enabled) => {
    const response = await getDocument('management', enabled);
    const path = '/api/applications/{id}/users/{userId}/consent';

    if (enabled) {
      expect(response.body.paths[path].delete.operationId).toBe('DeleteApplicationUserConsent');
    } else {
      expect(response.body.paths).not.toHaveProperty(path);
    }
  }
);

describe.each([
  { document: 'management', path: '/api/users/{userId}/grants' },
  { document: 'user', path: '/api/my-account/grants' },
])('GET $path OpenAPI', ({ document, path }) => {
  it.each([false, true])(
    'documents application consents only when enabled (%s)',
    async (enabled) => {
      const response = await getDocument(document, enabled);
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
  );
});
