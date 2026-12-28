import Koa from 'koa';
import { type OpenAPIV3 } from 'openapi-types';
import request from 'supertest';

import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from './init.js';

const routers = createRouters(new MockTenant());
const anonymousRouter = routers[3];

if (!anonymousRouter) {
  throw new Error('Missing anonymous router');
}

const app = new Koa().use(anonymousRouter.routes()).callback();

const getDocument = async (path: string) => {
  const response = await request(app).get(path).expect(200);

  return response.body as OpenAPIV3.Document;
};

const expect422Response = (document: OpenAPIV3.Document, path: string) => {
  expect(document.paths[path]?.post?.responses['422']).toBeDefined();
};

it('documents 422 responses for phone allowlist rejections on every verification-code send route', async () => {
  const experienceDocument = await getDocument('/.well-known/experience.openapi.json');
  expect422Response(experienceDocument, '/api/experience/verification/verification-code');
  expect422Response(experienceDocument, '/api/experience/verification/mfa-verification-code');

  const userDocument = await getDocument('/.well-known/user.openapi.json');
  expect422Response(userDocument, '/api/verifications/verification-code');

  const managementDocument = await getDocument('/.well-known/management.openapi.json');
  expect422Response(managementDocument, '/api/verification-codes');
});
