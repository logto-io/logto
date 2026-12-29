import Koa from 'koa';
import request from 'supertest';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from './init.js';

// Public documents must describe application consent without dev features.
beforeEach(() => {
  setDevFeaturesEnabled(false);
});

afterEach(resetDevFeaturesEnabled);

const getDocument = async (document: string) => {
  const router = createRouters(new MockTenant())[3];
  if (!router) {
    throw new Error('Missing public documentation router');
  }

  return request(new Koa().use(router.routes()).callback())
    .get(`/.well-known/${document}.openapi.json`)
    .expect(200);
};

it('documents Account consent revocation', async () => {
  const response = await getDocument('user');
  const application = '/api/my-account/applications/{applicationId}';
  const organization = `${application}/consent-organizations/{organizationId}`;

  expect(response.body.paths).toMatchObject({
    [application]: { delete: { operationId: 'RevokeApplicationConsent' } },
    [organization]: { delete: { operationId: 'RevokeApplicationOrganizationConsent' } },
  });
  expect(response.body.components.parameters).toMatchObject({
    applicationId: { name: 'applicationId', in: 'path', required: true },
    organizationId: { name: 'organizationId', in: 'path', required: true },
  });
});

it('documents Management consent revocation', async () => {
  const response = await getDocument('management');
  const path = '/api/applications/{id}/users/{userId}/consent';

  expect(response.body.paths[path].delete.operationId).toBe('DeleteApplicationUserConsent');
});

describe.each([
  { document: 'management', path: '/api/users/{userId}/grants' },
  { document: 'user', path: '/api/my-account/grants' },
])('GET $path OpenAPI', ({ document, path }) => {
  it('documents application consents', async () => {
    const response = await getDocument(document);
    const responseSchema: unknown =
      response.body.paths[path].get.responses['200'].content['application/json'].schema;

    expect(responseSchema).toMatchObject({
      required: ['grants'],
      properties: {
        grants: { type: 'array' },
        applicationConsents: {
          type: 'array',
          items: {
            properties: { application: { type: 'object' }, organizations: { type: 'array' } },
          },
        },
      },
    });
  });
});
