import * as SwaggerParser from '@apidevtools/swagger-parser';
import { ManagementApiScope, managementApiScopeCatalog, PredefinedScope } from '@logto/schemas';
import Validator from 'openapi-schema-validator';
import { type OpenAPIV3 } from 'openapi-types';

import { adminTenantApi } from '#src/api/api.js';
import { isDevFeaturesEnabled } from '#src/constants.js';

const { default: OpenApiSchemaValidator } = Validator;

describe('.well-known openapi.json endpoints', () => {
  it.each(['management', 'experience', 'user'])('should return %s.openapi.json', async (type) => {
    const response = await adminTenantApi.get(`.well-known/${type}.openapi.json`);

    expect(response).toHaveProperty('status', 200);
    expect(response.headers.get('content-type')).toContain('application/json');

    const json = await response.json<OpenAPIV3.Document>();

    const validator = new OpenApiSchemaValidator({ version: 3 });
    const result = validator.validate(json);
    expect(result.errors).toEqual([]);
    await expect(SwaggerParser.default.validate(json)).resolves.not.toThrow();
  });

  it('gates localized terms in management and public experience schemas', async () => {
    const { paths } = await adminTenantApi
      .get('.well-known/management.openapi.json')
      .json<OpenAPIV3.Document>();
    const signInExperience = paths['/api/sign-in-exp'];
    const schemas = [
      signInExperience?.patch?.requestBody,
      signInExperience?.patch?.responses['200'],
      signInExperience?.get?.responses['200'],
      paths['/api/.well-known/sign-in-exp']?.get?.responses['200'],
      paths['/api/.well-known/experience']?.get?.responses['200'],
    ];

    for (const entry of schemas) {
      const schema = entry && 'content' in entry && entry.content?.['application/json']?.schema;
      expect(schema).toHaveProperty('properties.termsOfUseUrl');
      if (isDevFeaturesEnabled) {
        expect(schema).toHaveProperty('properties.appendUiLocalesToTermsUrls.type', 'boolean');
      } else {
        expect(schema).not.toHaveProperty('properties.appendUiLocalesToTermsUrls');
      }
    }
  });

  it('publishes license operations without releasing IdP-initiated SSO', async () => {
    const json = await adminTenantApi
      .get('.well-known/management.openapi.json')
      .json<OpenAPIV3.Document>();

    expect(json.paths['/api/systems/license']?.get).toMatchObject({
      operationId: 'GetSystemLicense',
      responses: {
        '200': {
          content: {
            'application/json': {
              schema: { properties: { buildIntegrity: { type: 'string' } } },
            },
          },
        },
      },
    });
    expect(json.paths['/api/systems/license']?.put).toMatchObject({
      operationId: 'InstallSystemLicense',
    });
    expect(json.paths['/api/systems/license/usage-statement']?.get).toMatchObject({
      operationId: 'GetSystemLicenseUsageStatement',
    });

    if (!isDevFeaturesEnabled) {
      expect(json.paths['/api/sso-connectors/{id}/idp-initiated-auth-config']).toBeUndefined();
    }
  });

  // Arbitrary JSON object fields must declare `additionalProperties` so that
  // openapi-typescript emits `{ [k: string]: unknown }` instead of
  // `Record<string, never>`, which would forbid all properties at the type level.
  it('emits arbitrary-object fields as open objects', async () => {
    const response = await adminTenantApi.get('.well-known/management.openapi.json');
    const json = await response.json<OpenAPIV3.Document>();

    const requestBody = json.paths['/api/organizations']?.post?.requestBody as
      | OpenAPIV3.RequestBodyObject
      | undefined;
    const bodySchema = requestBody?.content['application/json']?.schema as
      | OpenAPIV3.SchemaObject
      | undefined;
    const customData = bodySchema?.properties?.customData as OpenAPIV3.SchemaObject | undefined;

    expect(customData?.type).toBe('object');
    expect(customData?.additionalProperties).toBe(true);
  });

  it('documents built-in Management API scopes and per-operation security requirements', async () => {
    const json = await adminTenantApi
      .get('.well-known/management.openapi.json')
      .json<OpenAPIV3.Document>();

    const oauth2Scheme = json.components?.securitySchemes?.OAuth2 as
      | OpenAPIV3.OAuth2SecurityScheme
      | undefined;

    expect(oauth2Scheme?.flows.clientCredentials?.scopes).toMatchObject({
      [PredefinedScope.All]: 'All scopes',
      ...Object.fromEntries(
        managementApiScopeCatalog.map(({ name, description }) => [name, description])
      ),
    });
    expect(json.security).toEqual([{ OAuth2: [PredefinedScope.All] }]);
    expect(json.paths['/api/users']?.get?.security).toEqual([
      { OAuth2: [ManagementApiScope.ReadUsers] },
      { OAuth2: [PredefinedScope.All] },
    ]);
    expect(json.paths['/api/roles']?.post?.security).toBeUndefined();
  });
});
