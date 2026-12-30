import Koa from 'koa';
import { OpenAPIV3 } from 'openapi-types';
import Sinon from 'sinon';
import request from 'supertest';

import { EnvSet } from '#src/env-set/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { createRouters } from '../init.js';

import { devFeatureSchemaExtension, devFeatureTag } from './utils/general.js';

const jsonSchema = 'content.application/json.schema';

type Flags = { isCloud: boolean; isDevFeaturesEnabled: boolean };

const getDocuments = async (flags: Flags) => {
  // Use the full router so the generator can validate supplements and operation IDs.
  const stub = Sinon.stub(EnvSet, 'values').value({
    ...EnvSet.values,
    ...flags,
    isUnitTest: false,
    isIntegrationTest: true,
  });

  try {
    const anonymous = createRouters(new MockTenant())[3];
    if (!anonymous) {
      throw new Error('Missing documentation router');
    }
    const client = request(new Koa().use(anonymous.routes()).callback());
    const get = async (path: string) => {
      const response = await client.get(path).expect(200);
      return response.body as OpenAPIV3.Document;
    };
    const management = await get('/.well-known/management.openapi.json');
    const account = await get('/.well-known/user.openapi.json');
    const experience = await get('/.well-known/experience.openapi.json');
    const swagger = await get('/swagger.json');
    return { management, account, experience, swagger };
  } finally {
    stub.restore();
  }
};

const publicDocuments = await getDocuments({ isCloud: false, isDevFeaturesEnabled: false });
const fullDocuments = await getDocuments({ isCloud: true, isDevFeaturesEnabled: true });

// A whole supplement can be gated without tagging individual operations.
// Compare only explicitly tagged operations across configurations.
const checkGatedOperations = (
  full: OpenAPIV3.Document,
  actual: OpenAPIV3.Document,
  flags: Flags
) => {
  for (const [path, item] of Object.entries(full.paths)) {
    for (const method of Object.values(OpenAPIV3.HttpMethods)) {
      const operation = item?.[method];
      const cloudOnly = operation?.tags?.includes('Cloud only');
      const devOnly = operation?.tags?.includes(devFeatureTag);
      if (!cloudOnly && !devOnly) {
        continue;
      }

      const enabled = (!cloudOnly || flags.isCloud) && (!devOnly || flags.isDevFeaturesEnabled);
      const published = actual.paths[path]?.[method];
      if (enabled) {
        expect(published).toBeDefined();
        expect(published?.operationId).toBe(operation?.operationId);
      } else {
        expect(published).toBeUndefined();
      }
    }
  }
};

describe('OpenAPI feature gates', () => {
  it.each([
    { isCloud: false, isDevFeaturesEnabled: false },
    { isCloud: false, isDevFeaturesEnabled: true },
    { isCloud: true, isDevFeaturesEnabled: false },
  ])('publishes only operations allowed by %j', async (flags) => {
    const actual =
      flags.isCloud || flags.isDevFeaturesEnabled ? await getDocuments(flags) : publicDocuments;
    for (const api of ['management', 'account', 'experience', 'swagger'] as const) {
      checkGatedOperations(fullDocuments[api], actual[api], flags);
      expect(JSON.stringify(actual[api])).not.toContain(devFeatureSchemaExtension);
    }
  });

  it('strips internal markers even when all features are enabled', () => {
    for (const document of Object.values(fullDocuments)) {
      expect(JSON.stringify(document)).not.toContain(devFeatureSchemaExtension);
    }
  });

  it('marks retained user operations as Cloud only', () => {
    const { paths } = fullDocuments.management;
    for (const operation of [
      paths['/api/dev-retained-users']?.get,
      paths['/api/dev-retained-users']?.post,
      paths['/api/dev-retained-users/{userId}']?.delete,
    ]) {
      expect(operation?.tags).toEqual(['Users', 'Cloud only']);
    }
  });

  it('gates consent revocation together with the Account API path parameters', () => {
    const application = '/api/my-account/applications/{applicationId}';
    for (const [api, path, operationId] of [
      ['account', application, 'RevokeApplicationConsent'],
      [
        'account',
        `${application}/consent-organizations/{organizationId}`,
        'RevokeApplicationOrganizationConsent',
      ],
      [
        'management',
        '/api/applications/{id}/users/{userId}/consent',
        'DeleteApplicationUserConsent',
      ],
    ] as const) {
      expect(fullDocuments[api].paths[path]?.delete?.operationId).toBe(operationId);
      expect(publicDocuments[api].paths[path]).toBeUndefined();
    }
    for (const name of ['applicationId', 'organizationId']) {
      expect(fullDocuments.account.components?.parameters?.[name]).toMatchObject({
        name,
        in: 'path',
        required: true,
      });
      expect(publicDocuments.account.components?.parameters?.[name]).toBeUndefined();
    }
  });

  it.each([
    ['account', '/api/my-account/grants'],
    ['management', '/api/users/{userId}/grants'],
  ] as const)('gates application consents without hiding grants in %s', (api, path) => {
    for (const documents of [publicDocuments, fullDocuments]) {
      const response = documents[api].paths[path]?.get?.responses[200];
      expect(response).toHaveProperty(`${jsonSchema}.required`, ['grants']);
      expect(response).toHaveProperty(`${jsonSchema}.properties.grants.type`, 'array');
    }
    const consents = `${jsonSchema}.properties.applicationConsents`;
    expect(publicDocuments[api].paths[path]?.get?.responses[200]).not.toHaveProperty(consents);
    const response = fullDocuments[api].paths[path]?.get?.responses[200];
    expect(response).toHaveProperty(`${consents}.type`, 'array');
    expect(response).toHaveProperty(`${consents}.items.properties.application.type`, 'object');
    expect(response).toHaveProperty(`${consents}.items.properties.organizations.type`, 'array');
  });
});

describe('public OpenAPI schemas', () => {
  it.each(['management', 'swagger'] as const)(
    'documents grant TTL limits and defaults in %s',
    (api) => {
      const { paths } = publicDocuments[api];
      const applications = paths['/api/applications'];
      const application = paths['/api/applications/{id}'];
      const ttl = 'properties.customClientMetadata.properties.grantTtlInDays';
      for (const body of [applications?.post?.requestBody, application?.patch?.requestBody]) {
        const field = `${jsonSchema}.${ttl}`;
        expect(body).toHaveProperty(`${field}.type`, 'integer');
        expect(body).toHaveProperty(`${field}.minimum`, 1);
        expect(body).toHaveProperty(`${field}.maximum`, 365);
        expect(body).toHaveProperty(`${field}.description`, expect.stringContaining('180'));
      }

      for (const operation of [
        applications?.post,
        application?.get,
        application?.patch,
        paths['/api/applications/{id}/legacy-secret']?.delete,
      ]) {
        expect(operation?.responses[200]).toHaveProperty(`${jsonSchema}.${ttl}`);
      }
      for (const operation of [
        applications?.get,
        paths['/api/roles/{id}/applications']?.get,
        paths['/api/organizations/{id}/applications']?.get,
      ]) {
        expect(operation?.responses[200]).toHaveProperty(`${jsonSchema}.items.${ttl}`);
      }
    }
  );

  it('documents provider token grants separately from application metadata', () => {
    const { management } = publicDocuments;
    const collection = '/api/applications/{applicationId}/provider-token-grants';
    const grant = management.paths[`${collection}/{connectorId}`];
    expect(management.paths[collection]?.get).toBeDefined();
    expect(grant?.put).toBeDefined();
    expect(grant?.delete).toBeDefined();
    expect(JSON.stringify(management)).not.toContain('providerTokenConnectorIds');
  });

  it('requires identity_id for provider tokens across both APIs', () => {
    const { management, account } = publicDocuments;
    const retrieval =
      management.paths['/api/users/{userId}/social-connectors/{connectorId}/access-token'];
    expect(retrieval?.post).toBeUndefined();
    expect(retrieval?.get?.requestBody).toBeUndefined();
    expect(retrieval?.get?.responses).not.toHaveProperty('409');
    const social = account.paths['/api/my-account/identities/{target}/access-token'];
    for (const operation of [
      retrieval?.get,
      social?.get,
      social?.put,
      account.paths['/api/my-account/sso-identities/{connectorId}/access-token']?.get,
    ]) {
      const response = operation?.responses[200];
      expect(response).toHaveProperty(`${jsonSchema}.properties.identity_id.type`, 'string');
      expect(response).toHaveProperty(
        `${jsonSchema}.required`,
        expect.arrayContaining(['identity_id'])
      );
    }
  });

  it('defines the trusted device parameters used by both APIs', () => {
    const { management, account, experience } = publicDocuments;
    expect(management.paths['/api/users/{userId}/trusted-devices']?.get).toBeDefined();
    expect(account.paths['/api/my-account/trusted-devices']?.get).toBeDefined();
    expect(experience.paths['/api/experience/profile/trusted-device']?.post).toBeDefined();
    for (const { components } of [management, account]) {
      expect(components?.parameters).toHaveProperty('trustedDeviceId');
      expect(components?.parameters).toHaveProperty('trustedDeviceId-root');
    }
  });

  it('distinguishes omitted terms policies on update from inherited values in responses', () => {
    const { get, put } =
      publicDocuments.management.paths['/api/applications/{applicationId}/sign-in-experience'] ??
      {};
    const description = `${jsonSchema}.properties.agreeToTermsPolicy.description`;
    for (const pattern of [/omit.*keep/i, /`null`.*tenant default/i, /new.*inherit/i]) {
      expect(put?.requestBody).toHaveProperty(description, expect.stringMatching(pattern));
    }
    for (const response of [get?.responses[200], put?.responses[200], put?.responses[201]]) {
      expect(response).toHaveProperty(
        description,
        expect.stringMatching(/`null`.*tenant default/i)
      );
      expect(response).toHaveProperty(description, expect.not.stringMatching(/omit/i));
    }
  });

  it('documents webhook retry fields in list and detail responses', () => {
    const { paths } = publicDocuments.management;
    for (const [path, schema] of [
      ['/api/hooks/{id}/recent-logs', `${jsonSchema}.items`],
      ['/api/logs', `${jsonSchema}.items`],
      ['/api/logs/{id}', jsonSchema],
    ] as const) {
      const response = paths[path]?.get?.responses[200];
      const payload = `${schema}.properties.payload.properties`;
      expect(response).toHaveProperty(`${payload}.attempts.type`, 'number');
      expect(response).toHaveProperty(`${payload}.nextAttemptAt.type`, 'number');
      expect(response).toHaveProperty(
        `${payload}.nextAttemptAt.description`,
        expect.stringMatching(/milliseconds/i)
      );
      expect(response).toHaveProperty(`${payload}.redeliveredFrom.type`, 'string');
    }
  });

  it('documents redaction and the asynchronous webhook redelivery response', () => {
    const operation =
      publicDocuments.management.paths['/api/hooks/{id}/recent-logs/{logId}/redeliver']?.post;
    expect(operation?.description).toContain('sanitized');
    expect(operation?.description).toContain('******');
    expect(operation?.operationId).toBe('CreateHookRecentLogRedeliver');
    expect(operation?.responses[202]).toHaveProperty(`${jsonSchema}.required`, ['logId']);
    expect(operation?.responses[202]).toHaveProperty(
      `${jsonSchema}.properties.logId.type`,
      'string'
    );
    expect(operation?.responses[429]).toHaveProperty(
      'description',
      expect.stringMatching(/queue/i)
    );
  });
});
