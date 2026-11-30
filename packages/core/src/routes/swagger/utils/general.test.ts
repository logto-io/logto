import fs from 'node:fs/promises';

import { type OpenAPIV3 } from 'openapi-types';

import { EnvSet } from '#src/env-set/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { type DeepPartial } from '#src/test-utils/tenant.js';

import {
  devFeatureSchemaExtension,
  removeDevFeatureParameters,
  removeDevFeatureSchemaProperties,
  removeUnnecessaryOperations,
} from './general.js';

const originalIsCloud = EnvSet.values.isCloud;

const createDevFeatureBooleanSchema = () =>
  ({
    type: 'boolean',
    [devFeatureSchemaExtension]: true,
  }) satisfies OpenAPIV3.SchemaObject & Record<typeof devFeatureSchemaExtension, true>;

const createDevFeatureStringSchema = () =>
  ({
    type: 'string',
    [devFeatureSchemaExtension]: true,
  }) satisfies OpenAPIV3.SchemaObject & Record<typeof devFeatureSchemaExtension, true>;

const createDocument = (): DeepPartial<OpenAPIV3.Document> => ({
  openapi: '3.0.1',
  info: {
    title: 'Test',
    version: '1.0.0',
  },
  paths: {
    '/api/mock': {
      patch: {
        parameters: [
          {
            name: 'stable',
            in: 'query',
            schema: { type: 'string' },
          },
          {
            name: 'betaParameter',
            in: 'query',
            schema: createDevFeatureStringSchema(),
          },
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'beta'],
                properties: {
                  name: {
                    type: 'string',
                  },
                  beta: createDevFeatureBooleanSchema(),
                },
              },
            },
          },
        },
      },
    },
  },
});

const createDevFeatureOperationDocument = (): DeepPartial<OpenAPIV3.Document> => ({
  openapi: '3.0.1',
  info: {
    title: 'Test',
    version: '1.0.0',
  },
  paths: {
    '/api/stable': {
      get: {
        tags: ['Stable'],
      },
    },
    '/api/dev': {
      get: {
        tags: ['Dev feature'],
      },
    },
  },
});

const loadSearchDocument = async (): Promise<DeepPartial<OpenAPIV3.Document>> =>
  JSON.parse(
    await fs.readFile(new URL('../../admin-user/search.openapi.json', import.meta.url), 'utf8')
  ) as DeepPartial<OpenAPIV3.Document>;

const loadSystemDocument = async (): Promise<DeepPartial<OpenAPIV3.Document>> =>
  JSON.parse(
    await fs.readFile(new URL('../../system.openapi.json', import.meta.url), 'utf8')
  ) as DeepPartial<OpenAPIV3.Document>;

describe('swagger general utils', () => {
  afterEach(() => {
    Reflect.set(EnvSet.values, 'isCloud', originalIsCloud);
    resetDevFeaturesEnabled();
  });

  it('should remove dev feature schema properties and parameters when dev features are disabled', () => {
    setDevFeaturesEnabled(false);

    const document = createDocument();
    removeDevFeatureParameters(document);
    removeDevFeatureSchemaProperties(document);

    expect(document).toMatchObject({
      paths: {
        '/api/mock': {
          patch: {
            parameters: [
              {
                name: 'stable',
                in: 'query',
                schema: { type: 'string' },
              },
            ],
            requestBody: {
              content: {
                'application/json': {
                  schema: {
                    required: ['name'],
                    properties: {
                      name: {
                        type: 'string',
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    expect(JSON.stringify(document)).not.toContain('beta');
    expect(JSON.stringify(document)).not.toContain('betaParameter');
    expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
  });

  it('should keep dev feature schema properties and parameters without exposing the internal marker when dev features are enabled', () => {
    setDevFeaturesEnabled(true);

    const document = createDocument();
    removeDevFeatureParameters(document);
    removeDevFeatureSchemaProperties(document);

    expect(document).toMatchObject({
      paths: {
        '/api/mock': {
          patch: {
            parameters: [
              {
                name: 'stable',
                in: 'query',
                schema: { type: 'string' },
              },
              {
                name: 'betaParameter',
                in: 'query',
                schema: { type: 'string' },
              },
            ],
            requestBody: {
              content: {
                'application/json': {
                  schema: {
                    required: ['name', 'beta'],
                    properties: {
                      beta: {
                        type: 'boolean',
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
  });

  it.each([
    [false, ['Stable']],
    [true, ['Stable', 'Beta']],
  ])(
    'should prune dev feature oneOf variants when dev features enabled is %s',
    (enabled, expectedTypes) => {
      setDevFeaturesEnabled(enabled);

      const schema = {
        oneOf: [
          { type: 'object', properties: { type: { enum: ['Stable'] } } },
          {
            type: 'object',
            [devFeatureSchemaExtension]: true,
            properties: { type: { enum: ['Beta'] } },
          },
        ],
      };
      removeDevFeatureSchemaProperties(schema);

      expect(schema.oneOf.map(({ properties }) => properties.type.enum[0])).toEqual(expectedTypes);
      expect(JSON.stringify(schema)).not.toContain(devFeatureSchemaExtension);
    }
  );

  it('should remove dev feature operations when dev features are disabled', () => {
    Reflect.set(EnvSet.values, 'isCloud', true);
    setDevFeaturesEnabled(false);

    const document = removeUnnecessaryOperations(createDevFeatureOperationDocument());

    expect(document.paths).toMatchObject({
      '/api/stable': {
        get: {
          tags: ['Stable'],
        },
      },
    });
    expect(document.paths).not.toHaveProperty('/api/dev');
  });

  it('should always expose user lookup parameters', async () => {
    setDevFeaturesEnabled(false);

    const document = await loadSearchDocument();
    removeUnnecessaryOperations(document);
    removeDevFeatureParameters(document);
    removeDevFeatureSchemaProperties(document);

    expect(document.paths?.['/api/users']?.get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'identityType' }),
        expect.objectContaining({ name: 'identityProvider' }),
        expect.objectContaining({ name: 'identityId' }),
        expect.objectContaining({
          name: 'customData',
          schema: { type: 'array', items: { type: 'string' } },
        }),
      ])
    );
    expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
  });

  it.each([false, true])(
    'should prune system license buildIntegrity based on dev features (%s)',
    async (enabled) => {
      setDevFeaturesEnabled(enabled);

      const document = await loadSystemDocument();
      removeUnnecessaryOperations(document);
      removeDevFeatureParameters(document);
      removeDevFeatureSchemaProperties(document);

      const responseSchema =
        document.paths?.['/api/systems/license']?.get?.responses?.['200'] &&
        'content' in document.paths['/api/systems/license'].get.responses['200']
          ? document.paths['/api/systems/license'].get.responses['200'].content?.[
              'application/json'
            ]?.schema
          : undefined;
      const properties =
        responseSchema && 'properties' in responseSchema ? responseSchema.properties : undefined;

      if (enabled) {
        expect(properties).toHaveProperty('buildIntegrity');
      } else {
        expect(properties).not.toHaveProperty('buildIntegrity');
      }
      expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
    }
  );
});
