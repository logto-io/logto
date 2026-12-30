import {
  applicationAccessControlRawRuleLimit,
  applicationAccessControlRuleLimit,
} from '@logto/schemas';
import Router from 'koa-router';

import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import {
  assembleSwaggerDocument,
  buildManagementApiBaseDocument,
  getSupplementDocuments,
} from '../swagger/utils/documents.js';
import { validateSupplement } from '../swagger/utils/general.js';
import { buildRouterObjects, groupRoutesByPath } from '../swagger/utils/operation.js';
import type { ManagementApiRouter } from '../types.js';

import applicationAccessControlRoutes from './application-access-control.js';

const path = '/api/applications/{applicationId}/access-control';
const formattedRuleLimit = applicationAccessControlRuleLimit.toLocaleString('en-US');
const formattedRawRuleLimit = applicationAccessControlRawRuleLimit.toLocaleString('en-US');

const buildApplicationAccessControlOpenApiDocument = async () => {
  const router: ManagementApiRouter = new Router();
  applicationAccessControlRoutes(router, new MockTenant());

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

describe('application access-control OpenAPI', () => {
  it('documents per-list rule limits on request and response schemas', async () => {
    const document = await buildApplicationAccessControlOpenApiDocument();
    const { get, put } = document.paths[path] ?? {};

    for (const container of [get?.responses[200], put?.requestBody, put?.responses[200]]) {
      for (const field of ['userIds', 'userRoleIds', 'organizationIds', 'organizationRoleRules']) {
        expect(container).toHaveProperty(
          `content.application/json.schema.properties.${field}.maxItems`,
          applicationAccessControlRuleLimit
        );
      }

      expect(container).toHaveProperty(
        'content.application/json.schema.properties.organizationRoleRules.items.properties.organizationRoleIds',
        expect.objectContaining({
          minItems: 1,
          maxItems: applicationAccessControlRuleLimit,
        })
      );
    }

    expect(put?.description).toContain(formattedRuleLimit);
    expect(put?.description).toContain(formattedRawRuleLimit);
    expect(put?.responses[400]).toHaveProperty(
      'description',
      expect.stringContaining(formattedRuleLimit)
    );
  });
});
