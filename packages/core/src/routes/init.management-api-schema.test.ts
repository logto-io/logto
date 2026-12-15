import {
  getSchemaClassification,
  jsonGuard,
  jsonObjectGuard,
  type SchemaClassification,
  unwrapClassifiedSchema,
} from '@logto/schemas';
import { deduplicate } from '@silverhand/essentials';
import { z } from 'zod';

import { isGuardMiddleware } from '#src/middleware/koa-guard.js';
import { maskManagementApiResponse } from '#src/middleware/management-api-schema.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { isRecord } from '#src/utils/type.js';

import { createRouters } from './init.js';

const getManagementRouter = (tenant: MockTenant) => {
  const managementRouter = createRouters(tenant)[2];

  if (!managementRouter) {
    throw new Error('Expected managementRouter from createRouters()');
  }

  return managementRouter;
};

const getInnerSchema = (schema: z.ZodTypeAny): unknown => {
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodReadonly ||
    schema instanceof z.ZodBranded
  ) {
    return schema.unwrap();
  }

  if (schema instanceof z.ZodDefault || schema instanceof z.ZodCatch) {
    return schema._def.innerType;
  }

  if (schema instanceof z.ZodEffects) {
    return schema.innerType();
  }
};

// eslint-disable-next-line complexity -- Mirrors the Zod combinators supported by management-api-schema.ts.
const collectClassifiedPaths = (
  schema: unknown,
  target: SchemaClassification['type'],
  path: readonly string[] = [],
  visited: ReadonlySet<z.ZodTypeAny> = new Set()
): string[] => {
  if (!(schema instanceof z.ZodType)) {
    return [];
  }

  const own = getSchemaClassification(schema)?.type === target ? [path.join('.') || '$'] : [];
  const source = unwrapClassifiedSchema(schema);

  if (source === jsonGuard || source === jsonObjectGuard) {
    return own;
  }

  if (schema instanceof z.ZodLazy) {
    if (visited.has(schema)) {
      return own;
    }

    return [
      ...own,
      ...collectClassifiedPaths(schema.schema, target, path, new Set([...visited, schema])),
    ];
  }

  const inner = getInnerSchema(schema);
  if (inner !== undefined) {
    return [...own, ...collectClassifiedPaths(inner, target, path, visited)];
  }

  if (schema instanceof z.ZodDiscriminatedUnion) {
    return [
      ...own,
      ...[...schema.optionsMap.values()].flatMap((option) =>
        collectClassifiedPaths(option, target, path, visited)
      ),
    ];
  }

  if (schema instanceof z.ZodUnion) {
    const alternatives: unknown = schema.options;
    return [
      ...own,
      ...(Array.isArray(alternatives)
        ? alternatives.flatMap((option) => collectClassifiedPaths(option, target, path, visited))
        : []),
    ];
  }

  if (schema instanceof z.ZodIntersection) {
    return [
      ...own,
      ...collectClassifiedPaths(schema._def.left, target, path, visited),
      ...collectClassifiedPaths(schema._def.right, target, path, visited),
    ];
  }

  if (schema instanceof z.ZodPipeline) {
    return [
      ...own,
      ...collectClassifiedPaths(schema._def.in, target, path, visited),
      ...collectClassifiedPaths(schema._def.out, target, path, visited),
    ];
  }

  if (schema instanceof z.ZodObject) {
    const objectShape: unknown = schema.shape;
    const shapePaths = isRecord(objectShape)
      ? Object.entries(objectShape).flatMap(([key, field]) =>
          collectClassifiedPaths(field, target, [...path, key], visited)
        )
      : [];
    const catchallPaths =
      schema._def.catchall instanceof z.ZodNever
        ? []
        : collectClassifiedPaths(schema._def.catchall, target, [...path, '*'], visited);
    return [...own, ...shapePaths, ...catchallPaths];
  }

  if (schema instanceof z.ZodRecord) {
    return [...own, ...collectClassifiedPaths(schema.valueSchema, target, [...path, '*'], visited)];
  }

  if (schema instanceof z.ZodArray) {
    return [...own, ...collectClassifiedPaths(schema.element, target, [...path, '[]'], visited)];
  }

  if (schema instanceof z.ZodTuple) {
    const tupleItems: unknown = schema.items;
    const itemPaths = Array.isArray(tupleItems)
      ? tupleItems.flatMap((item, index) =>
          collectClassifiedPaths(item, target, [...path, String(index)], visited)
        )
      : [];
    const restPaths = schema._def.rest
      ? collectClassifiedPaths(schema._def.rest, target, [...path, '[]'], visited)
      : [];
    return [...own, ...itemPaths, ...restPaths];
  }

  return own;
};

const buildCredentialLeaf = (schema: unknown, canary: string): unknown => {
  const source = unwrapClassifiedSchema(schema);
  if (source instanceof z.ZodArray) {
    return [canary];
  }

  if (
    source instanceof z.ZodRecord ||
    source instanceof z.ZodObject ||
    source === jsonObjectGuard ||
    source === jsonGuard
  ) {
    return { canaryKey: canary };
  }

  return canary;
};

// eslint-disable-next-line complexity -- Mirrors Zod combinators to synthesize canary payloads for every credential branch.
const buildCanaryPayloads = (
  schema: unknown,
  canary: string,
  visited: ReadonlySet<z.ZodTypeAny> = new Set()
): unknown[] => {
  if (!(schema instanceof z.ZodType)) {
    return [];
  }

  if (getSchemaClassification(schema)?.type === 'credential') {
    return [buildCredentialLeaf(schema, canary)];
  }

  const source = unwrapClassifiedSchema(schema);
  if (source === jsonGuard || source === jsonObjectGuard) {
    return [];
  }

  if (schema instanceof z.ZodLazy) {
    if (visited.has(schema)) {
      return [];
    }

    return buildCanaryPayloads(schema.schema, canary, new Set([...visited, schema]));
  }

  const inner = getInnerSchema(schema);
  if (inner !== undefined) {
    return buildCanaryPayloads(inner, canary, visited);
  }

  if (schema instanceof z.ZodDiscriminatedUnion) {
    const options: ReadonlyMap<unknown, z.ZodType> = schema.optionsMap;
    return [...options.entries()].flatMap(([discriminatorValue, option]) =>
      buildCanaryPayloads(option, canary, visited).map((payload) =>
        isRecord(payload) ? { [schema.discriminator]: discriminatorValue, ...payload } : payload
      )
    );
  }

  if (schema instanceof z.ZodUnion) {
    const alternatives: unknown = schema.options;
    return Array.isArray(alternatives)
      ? alternatives.flatMap((option) => buildCanaryPayloads(option, canary, visited))
      : [];
  }

  if (schema instanceof z.ZodIntersection) {
    const left = buildCanaryPayloads(schema._def.left, canary, visited);
    const right = buildCanaryPayloads(schema._def.right, canary, visited);
    if (left.length === 0) {
      return right;
    }
    if (right.length === 0) {
      return left;
    }

    return left.flatMap((leftEntry) =>
      right.map((rightEntry) =>
        isRecord(leftEntry) && isRecord(rightEntry) ? { ...leftEntry, ...rightEntry } : leftEntry
      )
    );
  }

  if (schema instanceof z.ZodPipeline) {
    const out = buildCanaryPayloads(schema._def.out, canary, visited);
    return out.length > 0 ? out : buildCanaryPayloads(schema._def.in, canary, visited);
  }

  if (schema instanceof z.ZodObject) {
    const objectShape: unknown = schema.shape;
    if (!isRecord(objectShape)) {
      return [];
    }

    const baseLiterals = Object.fromEntries(
      Object.entries(objectShape)
        .filter(([, field]) => field instanceof z.ZodLiteral)
        .map(([key, field]) => [key, (field as z.ZodLiteral<unknown>).value])
    );
    const credentialFields = Object.entries(objectShape)
      .map(([key, field]) => [key, buildCanaryPayloads(field, canary, visited)] as const)
      .filter(([, payloads]) => payloads.length > 0);

    if (credentialFields.length === 0) {
      return [];
    }

    return credentialFields.reduce<Array<Record<string, unknown>>>(
      (accumulator, [key, payloads]) =>
        accumulator.flatMap((entry) => payloads.map((payload) => ({ ...entry, [key]: payload }))),
      [baseLiterals]
    );
  }

  if (schema instanceof z.ZodRecord) {
    return buildCanaryPayloads(schema.valueSchema, canary, visited).map((payload) => ({
      Authorization: payload,
      'X-Custom-Header': payload,
    }));
  }

  if (schema instanceof z.ZodArray) {
    const elements = buildCanaryPayloads(schema.element, canary, visited);
    return elements.length > 0 ? [elements] : [];
  }

  if (schema instanceof z.ZodTuple) {
    const tupleItems: unknown = schema.items;
    if (!Array.isArray(tupleItems)) {
      return [];
    }

    const itemPayloads = tupleItems.map((item) => buildCanaryPayloads(item, canary, visited));
    if (itemPayloads.every((payloads) => payloads.length === 0)) {
      return [];
    }

    return [itemPayloads.map((payloads) => payloads[0])];
  }

  return [];
};

const findCanaryPaths = (
  value: unknown,
  canary: string,
  path: readonly string[] = []
): string[] => {
  if (value === canary) {
    return [path.join('.') || '$'];
  }

  if (Array.isArray(value)) {
    return value.flatMap((entry, index) =>
      findCanaryPaths(entry, canary, [...path, String(index)])
    );
  }

  if (isRecord(value)) {
    return Object.entries(value).flatMap(([key, entry]) =>
      findCanaryPaths(entry, canary, [...path, key])
    );
  }

  return [];
};

const assertCanaryMasking = (
  response: z.ZodType,
  allowUnmaskedCredentials: readonly string[],
  canary: string
) => {
  const payloads = buildCanaryPayloads(response, canary);
  expect(payloads.length).toBeGreaterThan(0);

  for (const payload of payloads) {
    const masked = maskManagementApiResponse(response, payload, allowUnmaskedCredentials);
    const survivingPaths = findCanaryPaths(masked, canary);
    const expectedSurvivingPaths = allowUnmaskedCredentials.filter(
      (key) => isRecord(payload) && findCanaryPaths(payload[key], canary).length > 0
    );
    expect(survivingPaths).toEqual(expectedSurvivingPaths);
  }
};

const toSortedObject = <Value>(entries: Array<[string, Value]>) =>
  Object.fromEntries(entries.toSorted(([left], [right]) => left.localeCompare(right)));

describe('Management API mounted route schema classifications', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it.each([false, true])(
    'snapshots credential response paths and code body paths and verifies canary masking (devFeaturesEnabled=%s)',
    (devFeaturesEnabled) => {
      setDevFeaturesEnabled(devFeaturesEnabled);
      const managementRouter = getManagementRouter(new MockTenant());
      const routeLayers = managementRouter.stack.filter((layer) => layer.methods.length > 0);
      const canary = 'canary-secret-value';

      const credentialResponses: Array<[string, string[]]> = [];
      const allowUnmaskedResponses: Array<[string, readonly string[]]> = [];
      const codeBodies: Array<[string, string[]]> = [];

      for (const layer of routeLayers) {
        const guardMiddleware = layer.stack.find((middleware) => isGuardMiddleware(middleware));
        if (!guardMiddleware) {
          continue;
        }

        const { body, response, allowUnmaskedCredentials = [] } = guardMiddleware.config;
        const methods = layer.methods.filter((method) => method !== 'HEAD');

        const responsePaths = response
          ? deduplicate(collectClassifiedPaths(response, 'credential')).toSorted()
          : [];
        if (response && responsePaths.length > 0) {
          for (const method of methods) {
            // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect route snapshot entries
            credentialResponses.push([`${method} ${layer.path}`, responsePaths]);
            if (allowUnmaskedCredentials.length > 0) {
              // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect route snapshot entries
              allowUnmaskedResponses.push([`${method} ${layer.path}`, allowUnmaskedCredentials]);
            }
          }

          assertCanaryMasking(response, allowUnmaskedCredentials, canary);
        }

        const bodyPaths = body ? deduplicate(collectClassifiedPaths(body, 'code')).toSorted() : [];
        if (bodyPaths.length > 0) {
          for (const method of methods) {
            // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect route snapshot entries
            codeBodies.push([`${method} ${layer.path}`, bodyPaths]);
          }
        }
      }

      expect({
        credentialResponses: toSortedObject(credentialResponses),
        allowUnmaskedResponses: toSortedObject(allowUnmaskedResponses),
        codeBodies: toSortedObject(codeBodies),
      }).toEqual({
        credentialResponses: {
          'DELETE /applications/:id/legacy-secret': ['secret'],
          'GET /applications': ['[].secret'],
          'GET /applications/:id': ['secret'],
          'GET /applications/:id/secrets': ['[].value'],
          'GET /captcha-provider': ['config.secretKey'],
          'GET /configs/actions': ['[].value.environmentVariables.*'],
          'GET /configs/actions/:actionType': ['environmentVariables.*'],
          'GET /configs/jwt-customizer': ['[].value.environmentVariables.*'],
          'GET /configs/jwt-customizer/:tokenTypePath': ['environmentVariables.*'],
          'GET /connectors': ['[].config'],
          'GET /connectors/:id': ['config'],
          'GET /hooks': ['[].config.headers.*', '[].signingKey'],
          'GET /hooks/:id': ['config.headers.*', 'signingKey'],
          'GET /one-time-tokens': ['[].token'],
          'GET /one-time-tokens/:id': ['token'],
          'GET /organizations/:id/applications': ['[].secret'],
          'GET /organizations/:id/jit/sso-connectors': ['[].config'],
          'GET /roles/:id/applications': ['[].secret'],
          'GET /sso-connectors': ['[].config', '[].providerConfig'],
          'GET /sso-connectors/:id': ['config', 'providerConfig'],
          'GET /users/:userId/personal-access-tokens': ['[].value'],
          'PATCH /applications/:id': ['secret'],
          'PATCH /applications/:id/secrets/:name': ['value'],
          'PATCH /configs/actions/:actionType': ['environmentVariables.*'],
          'PATCH /configs/jwt-customizer/:tokenTypePath': ['environmentVariables.*'],
          'PATCH /connectors/:id': ['config'],
          'PATCH /hooks/:id': ['config.headers.*', 'signingKey'],
          'PATCH /hooks/:id/signing-key': ['config.headers.*', 'signingKey'],
          'PATCH /sso-connectors/:id': ['config', 'providerConfig'],
          'PATCH /users/:userId/personal-access-tokens': ['value'],
          'PATCH /users/:userId/personal-access-tokens/:name': ['value'],
          'POST /applications': ['secret'],
          'POST /applications/:id/secrets': ['value'],
          'POST /connectors': ['config'],
          'POST /hooks': ['config.headers.*', 'signingKey'],
          'POST /one-time-tokens': ['token'],
          'POST /one-time-tokens/verify': ['token'],
          'POST /sso-connectors': ['config'],
          'POST /users/:userId/personal-access-tokens': ['value'],
          'PUT /captcha-provider': ['config.secretKey'],
          'PUT /configs/actions/:actionType': ['environmentVariables.*'],
          'PUT /configs/jwt-customizer/:tokenTypePath': ['environmentVariables.*'],
          'PUT /one-time-tokens/:id/status': ['token'],
        },
        allowUnmaskedResponses: {
          'PATCH /hooks/:id/signing-key': ['signingKey'],
          'POST /hooks': ['signingKey'],
          'POST /one-time-tokens': ['token'],
        },
        codeBodies: {
          'PATCH /account-center': ['customCss'],
          'PATCH /organizations/:id': ['customCss'],
          'PATCH /sign-in-exp': ['customContent', 'customCss', 'customUiAssets', 'customUiCsp'],
          'POST /organizations': ['customCss'],
          'PUT /applications/:applicationId/sign-in-experience': ['customCss'],
        },
      });
    }
  );
});
