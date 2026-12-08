import fs from 'node:fs/promises';

import Router from 'koa-router';
import { type OpenAPIV3 } from 'openapi-types';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { type DeepPartial, MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import adminUserGrantRoutes from '../admin-user/grants.js';
import {
  assembleSwaggerDocument,
  buildManagementApiBaseDocument,
  buildUserApiBaseDocument,
} from '../swagger/utils/documents.js';
import {
  devFeatureSchemaExtension,
  removeUnnecessaryOperations,
  validateSupplement,
  validateSwaggerDocument,
} from '../swagger/utils/general.js';
import { buildRouterObjects, groupRoutesByPath } from '../swagger/utils/operation.js';
import { type ManagementApiRouter, type UserRouter } from '../types.js';

import accountRoutes from './index.js';

const loadSupplement = async (relativePath: string): Promise<DeepPartial<OpenAPIV3.Document>> =>
  removeUnnecessaryOperations(
    JSON.parse(
      await fs.readFile(new URL(relativePath, import.meta.url), 'utf8')
    ) as DeepPartial<OpenAPIV3.Document>
  );

const buildAccountOpenApiDocument = async () => {
  const router: UserRouter = new Router();
  accountRoutes(router, new MockTenant());

  const routes = buildRouterObjects([router]);
  const { pathMap, tags } = groupRoutesByPath(routes);
  const baseDocument = buildUserApiBaseDocument(pathMap, tags, 'https://logto.test');
  const supplement = await loadSupplement('./index.openapi.json');

  validateSupplement(baseDocument, supplement);
  const document = assembleSwaggerDocument(
    [supplement],
    baseDocument,
    createContextWithRouteParameters()
  );
  validateSwaggerDocument(document);

  return document;
};

const buildAdminUserGrantsOpenApiDocument = async () => {
  const router: ManagementApiRouter = new Router();
  adminUserGrantRoutes(router, new MockTenant());

  const routes = buildRouterObjects([router]);
  const { pathMap, tags } = groupRoutesByPath(routes);
  const baseDocument = buildManagementApiBaseDocument(pathMap, tags, 'https://logto.test');
  const supplement = await loadSupplement('../admin-user/grants.openapi.json');

  validateSupplement(baseDocument, supplement);
  const document = assembleSwaggerDocument(
    [supplement],
    baseDocument,
    createContextWithRouteParameters()
  );

  return document;
};

const isSchemaObject = (
  value: OpenAPIV3.ReferenceObject | OpenAPIV3.SchemaObject | undefined
): value is OpenAPIV3.SchemaObject => Boolean(value && !('$ref' in value));

const getGrantItemProperties = (document: OpenAPIV3.Document, path: string) => {
  const response = document.paths[path]?.get?.responses['200'];

  if (!response || !('content' in response)) {
    return;
  }

  const rootSchema = response.content?.['application/json']?.schema;

  if (!isSchemaObject(rootSchema)) {
    return;
  }

  const grantsSchema = rootSchema.properties?.grants;

  if (!isSchemaObject(grantsSchema) || !('items' in grantsSchema)) {
    return;
  }

  return isSchemaObject(grantsSchema.items) ? grantsSchema.items.properties : undefined;
};

describe('grants OpenAPI dev feature gating', () => {
  afterEach(resetDevFeaturesEnabled);

  it('hides new endpoints, parameters, and organizations field when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);

    const [accountDocument, adminDocument] = await Promise.all([
      buildAccountOpenApiDocument(),
      buildAdminUserGrantsOpenApiDocument(),
    ]);

    expect(accountDocument.paths['/api/my-account/applications/{applicationId}']).toBeUndefined();
    expect(
      accountDocument.paths[
        '/api/my-account/applications/{applicationId}/consent-organizations/{organizationId}'
      ]
    ).toBeUndefined();
    expect(accountDocument.components?.parameters).not.toHaveProperty('applicationId');
    expect(accountDocument.components?.parameters).not.toHaveProperty('organizationId');

    const accountGrantProperties = getGrantItemProperties(
      accountDocument,
      '/api/my-account/grants'
    );
    const adminGrantProperties = getGrantItemProperties(
      adminDocument,
      '/api/users/{userId}/grants'
    );

    expect(accountGrantProperties).not.toHaveProperty('organizations');
    expect(adminGrantProperties).not.toHaveProperty('organizations');
    expect(JSON.stringify(accountDocument)).not.toContain(devFeatureSchemaExtension);
    expect(JSON.stringify(adminDocument)).not.toContain(devFeatureSchemaExtension);
  });

  it('exposes new endpoints, parameters, and organizations field without internal markers when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);

    const [accountDocument, adminDocument] = await Promise.all([
      buildAccountOpenApiDocument(),
      buildAdminUserGrantsOpenApiDocument(),
    ]);

    expect(accountDocument.components?.parameters).toHaveProperty('applicationId');
    expect(accountDocument.components?.parameters).toHaveProperty('organizationId');

    expect(
      accountDocument.paths['/api/my-account/applications/{applicationId}']?.delete
    ).toMatchObject({
      operationId: 'DeleteMyAccountApplication',
      parameters: [{ $ref: '#/components/parameters/applicationId' }],
    });
    expect(
      accountDocument.paths[
        '/api/my-account/applications/{applicationId}/consent-organizations/{organizationId}'
      ]?.delete
    ).toMatchObject({
      operationId: 'DeleteMyAccountApplicationConsentOrganization',
      parameters: [
        { $ref: '#/components/parameters/applicationId' },
        { $ref: '#/components/parameters/organizationId' },
      ],
    });

    const expectedOrganizationsSchema = {
      type: 'array',
      description:
        'Organizations consented by the user for this registered third-party application. Omitted for first-party applications and CIMD clients.',
      items: {
        type: 'object',
        required: ['id', 'name'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
        },
      },
    };

    expect(getGrantItemProperties(accountDocument, '/api/my-account/grants')).toMatchObject({
      organizations: expectedOrganizationsSchema,
    });
    expect(getGrantItemProperties(adminDocument, '/api/users/{userId}/grants')).toMatchObject({
      organizations: expectedOrganizationsSchema,
    });
    expect(JSON.stringify(accountDocument)).not.toContain(devFeatureSchemaExtension);
    expect(JSON.stringify(adminDocument)).not.toContain(devFeatureSchemaExtension);
  });
});
