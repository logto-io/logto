import { isObject } from '@silverhand/essentials';
import Koa from 'koa';
import { type OpenAPIV3 } from 'openapi-types';
import request from 'supertest';

import { devFeatureSchemaExtension } from '#src/routes/swagger/utils/general.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

afterEach(resetDevFeaturesEnabled);

const createAnonymousRequest = () => {
  const router = createRouters(new MockTenant())[3];

  if (!router) {
    throw new Error('Missing anonymous documentation router');
  }

  return request(new Koa().use(router.routes()).callback());
};

const getJsonSchema = (container: unknown): OpenAPIV3.SchemaObject => {
  if (
    !isObject(container) ||
    !('content' in container) ||
    !isObject(container.content) ||
    !('application/json' in container.content)
  ) {
    throw new Error('Missing content object in OpenAPI container');
  }

  const jsonContent = container.content['application/json'];

  if (!isObject(jsonContent) || !('schema' in jsonContent) || !isObject(jsonContent.schema)) {
    throw new Error('Missing application/json schema in OpenAPI container');
  }

  return jsonContent.schema as OpenAPIV3.SchemaObject;
};

const getCustomClientMetadataProperties = (
  schema: OpenAPIV3.SchemaObject
): Record<string, unknown> => {
  const target = schema.type === 'array' ? schema.items : schema;

  if (!isObject(target) || !('properties' in target) || !isObject(target.properties)) {
    return {};
  }

  const { customClientMetadata } = target.properties;

  if (
    !isObject(customClientMetadata) ||
    !('properties' in customClientMetadata) ||
    !isObject(customClientMetadata.properties)
  ) {
    return {};
  }

  return customClientMetadata.properties;
};

describe('application grantTtlInDays OpenAPI', () => {
  it.each(['/.well-known/management.openapi.json', '/swagger.json'])(
    'omits grantTtlInDays across %s when dev features are disabled',
    async (endpoint) => {
      setDevFeaturesEnabled(false);

      const response = await createAnonymousRequest().get(endpoint).expect(200);
      const serialized = JSON.stringify(response.body);

      expect(serialized).not.toContain('grantTtlInDays');
      expect(serialized).not.toContain(devFeatureSchemaExtension);
    }
  );

  it('exposes grantTtlInDays on application endpoints when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);

    const response = await createAnonymousRequest()
      .get('/.well-known/management.openapi.json')
      .expect(200);
    const document = response.body as OpenAPIV3.Document;
    const { paths } = document;

    const schemasToCheck: OpenAPIV3.SchemaObject[] = [
      getJsonSchema(paths['/api/applications']?.get?.responses['200']),
      getJsonSchema(paths['/api/applications']?.post?.requestBody),
      getJsonSchema(paths['/api/applications']?.post?.responses['200']),
      getJsonSchema(paths['/api/applications/{id}']?.get?.responses['200']),
      getJsonSchema(paths['/api/applications/{id}']?.patch?.requestBody),
      getJsonSchema(paths['/api/applications/{id}']?.patch?.responses['200']),
      getJsonSchema(paths['/api/applications/{id}/legacy-secret']?.delete?.responses['200']),
      getJsonSchema(paths['/api/roles/{id}/applications']?.get?.responses['200']),
      getJsonSchema(paths['/api/organizations/{id}/applications']?.get?.responses['200']),
    ];

    for (const schema of schemasToCheck) {
      expect(getCustomClientMetadataProperties(schema)).toHaveProperty('grantTtlInDays');
    }

    for (const container of [
      paths['/api/applications']?.post?.requestBody,
      paths['/api/applications/{id}']?.patch?.requestBody,
    ]) {
      const property = getCustomClientMetadataProperties(getJsonSchema(container)).grantTtlInDays;
      expect(property).toMatchObject({ type: 'number' });
      const description =
        isObject(property) && 'description' in property ? property.description : undefined;
      expect(typeof description === 'string' && description.includes('180')).toBe(true);
    }

    expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
  });
});
