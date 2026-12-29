import Koa from 'koa';
import { type OpenAPIV3 } from 'openapi-types';
import request from 'supertest';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from './init.js';

const getDocument = async (path: string) => {
  const routers = createRouters(new MockTenant());
  const anonymousRouter = routers[3];

  if (!anonymousRouter) {
    throw new Error('Missing anonymous router');
  }

  const app = new Koa().use(anonymousRouter.routes()).callback();
  const response = await request(app).get(path).expect(200);

  return response.body as OpenAPIV3.Document;
};

const experienceVerificationCodePath = '/api/experience/verification/verification-code';
const experienceMfaVerificationCodePath = '/api/experience/verification/mfa-verification-code';
const userVerificationCodePath = '/api/verifications/verification-code';
const managementVerificationCodePath = '/api/verification-codes';

const getResponseDescription = (document: OpenAPIV3.Document, path: string, status: string) => {
  const response = document.paths[path]?.post?.responses[status];

  if (!response || '$ref' in response) {
    return;
  }

  return response.description;
};

const getVerificationCodeDocuments = async () => {
  const [experienceDocument, userDocument, managementDocument] = await Promise.all([
    getDocument('/.well-known/experience.openapi.json'),
    getDocument('/.well-known/user.openapi.json'),
    getDocument('/.well-known/management.openapi.json'),
  ]);

  return { experienceDocument, userDocument, managementDocument };
};

afterEach(() => {
  resetDevFeaturesEnabled();
});

it('documents phone allowlist rejections when dev features are enabled', async () => {
  setDevFeaturesEnabled(true);
  const { experienceDocument, userDocument, managementDocument } =
    await getVerificationCodeDocuments();

  const phoneAllowlistDescription = /phone number's country calling code is not allowed/i;

  expect(getResponseDescription(experienceDocument, experienceVerificationCodePath, '422')).toMatch(
    /email blocklist/i
  );
  expect(getResponseDescription(experienceDocument, experienceVerificationCodePath, '422')).toMatch(
    phoneAllowlistDescription
  );
  expect(
    getResponseDescription(experienceDocument, experienceMfaVerificationCodePath, '422')
  ).toMatch(phoneAllowlistDescription);
  expect(getResponseDescription(userDocument, userVerificationCodePath, '422')).toMatch(
    /email blocklist/i
  );
  expect(getResponseDescription(userDocument, userVerificationCodePath, '422')).toMatch(
    phoneAllowlistDescription
  );
  expect(getResponseDescription(managementDocument, managementVerificationCodePath, '422')).toMatch(
    phoneAllowlistDescription
  );

  for (const document of [experienceDocument, userDocument, managementDocument]) {
    expect(JSON.stringify(document)).toContain('verification_code.phone_number_not_allowed');
  }
});

it('keeps the email blocklist 422 and hides phone allowlist docs when dev features are disabled', async () => {
  setDevFeaturesEnabled(false);
  const { experienceDocument, userDocument, managementDocument } =
    await getVerificationCodeDocuments();

  expect(getResponseDescription(experienceDocument, experienceVerificationCodePath, '422')).toMatch(
    /email blocklist policy/i
  );
  expect(
    getResponseDescription(experienceDocument, experienceMfaVerificationCodePath, '422')
  ).toBeUndefined();
  expect(getResponseDescription(userDocument, userVerificationCodePath, '422')).toMatch(
    /email blocklist policy/i
  );
  expect(
    getResponseDescription(managementDocument, managementVerificationCodePath, '422')
  ).toBeUndefined();

  for (const document of [experienceDocument, userDocument, managementDocument]) {
    expect(JSON.stringify(document)).not.toContain('verification_code.phone_number_not_allowed');
  }
});
