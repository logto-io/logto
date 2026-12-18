import fs from 'node:fs/promises';

import Router from 'koa-router';
import { type OpenAPIV3 } from 'openapi-types';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { type DeepPartial, MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import {
  assembleSwaggerDocument,
  buildManagementApiBaseDocument,
} from '../swagger/utils/documents.js';
import {
  devFeatureSchemaExtension,
  removeUnnecessaryOperations,
  validateSupplement,
} from '../swagger/utils/general.js';
import { buildRouterObjects, groupRoutesByPath } from '../swagger/utils/operation.js';
import type { ManagementApiRouter } from '../types.js';

import applicationSignInExperienceRoutes from './application-sign-in-experience.js';

const loadSupplement = async (): Promise<DeepPartial<OpenAPIV3.Document>> =>
  removeUnnecessaryOperations(
    JSON.parse(
      await fs.readFile(new URL('application-sign-in-experience.openapi.json', import.meta.url), {
        encoding: 'utf8',
      })
    ) as DeepPartial<OpenAPIV3.Document>
  );

const buildApplicationSignInExperienceOpenApiDocument = async () => {
  const router: ManagementApiRouter = new Router();
  applicationSignInExperienceRoutes(router, new MockTenant());

  const routes = buildRouterObjects([router]);
  const { pathMap, tags } = groupRoutesByPath(routes);
  const baseDocument = buildManagementApiBaseDocument(pathMap, tags, 'https://logto.test');
  const supplement = await loadSupplement();

  validateSupplement(baseDocument, supplement);

  return assembleSwaggerDocument([supplement], baseDocument, createContextWithRouteParameters());
};

describe('application sign-in experience OpenAPI', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('exposes agreeToTermsPolicy when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);
    const document = await buildApplicationSignInExperienceOpenApiDocument();
    const serialized = JSON.stringify(document);

    expect(serialized).toContain('"agreeToTermsPolicy"');
    expect(serialized).not.toContain(devFeatureSchemaExtension);
  });

  it('hides agreeToTermsPolicy when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const document = await buildApplicationSignInExperienceOpenApiDocument();
    const serialized = JSON.stringify(document);

    expect(serialized).not.toContain('agreeToTermsPolicy');
    expect(serialized).not.toContain('agreement policy');
  });
});
