import Router from 'koa-router';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import {
  assembleSwaggerDocument,
  buildManagementApiBaseDocument,
  getSupplementDocuments,
} from '../swagger/utils/documents.js';
import { devFeatureSchemaExtension, validateSupplement } from '../swagger/utils/general.js';
import { buildRouterObjects, groupRoutesByPath } from '../swagger/utils/operation.js';
import type { ManagementApiRouter } from '../types.js';

import applicationSignInExperienceRoutes from './application-sign-in-experience.js';

const path = '/api/applications/{applicationId}/sign-in-experience';
const policyDescription =
  'content.application/json.schema.properties.agreeToTermsPolicy.description';

const buildApplicationSignInExperienceOpenApiDocument = async () => {
  const router: ManagementApiRouter = new Router();
  applicationSignInExperienceRoutes(router, new MockTenant());

  const routes = buildRouterObjects([router]);
  const { pathMap, tags } = groupRoutesByPath(routes);
  const baseDocument = buildManagementApiBaseDocument(pathMap, tags, 'https://logto.test');
  const documents = await getSupplementDocuments('routes/applications');
  const supplements = documents.filter(({ paths }) => paths?.[path]);

  for (const supplement of supplements) {
    validateSupplement(baseDocument, supplement);
  }

  return assembleSwaggerDocument(supplements, baseDocument, createContextWithRouteParameters());
};

describe('application sign-in experience OpenAPI', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('documents first-party terms overrides when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);
    const document = await buildApplicationSignInExperienceOpenApiDocument();
    const { get, put } = document.paths[path] ?? {};

    for (const operation of [get, put]) {
      expect(operation?.description).toMatch(
        /first-party.*terms of use url.*privacy policy url.*agreement policy/i
      );
      expect(operation?.description).toMatch(/third-party.*terms links/i);
    }

    for (const pattern of [/omit.*keep/i, /`null`.*tenant default/i, /new.*inherit/i]) {
      expect(put?.requestBody).toHaveProperty(policyDescription, expect.stringMatching(pattern));
    }

    for (const response of [get?.responses[200], put?.responses[200], put?.responses[201]]) {
      expect(response).toHaveProperty(
        policyDescription,
        expect.stringMatching(/`null`.*tenant default/i)
      );
      expect(response).toHaveProperty(policyDescription, expect.not.stringMatching(/omit/i));
    }
    expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
  });

  it('hides agreeToTermsPolicy when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const document = await buildApplicationSignInExperienceOpenApiDocument();
    const { get, put } = document.paths[path] ?? {};
    const serialized = JSON.stringify(document);

    for (const operation of [get, put]) {
      expect(operation?.description).toContain('custom CSS');
      expect(operation?.description).not.toMatch(
        /first-party.*(?:terms of use url|privacy policy url)/i
      );
      expect(operation?.description).toMatch(/third-party.*terms links/i);
    }
    expect(serialized).not.toContain('agreeToTermsPolicy');
    expect(serialized).not.toContain('agreement policy');
  });
});
