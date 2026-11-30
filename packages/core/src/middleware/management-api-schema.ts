import {
  getSchemaClassification,
  jsonGuard,
  jsonObjectGuard,
  PredefinedScope,
  type SchemaClassification,
  unwrapClassifiedSchema,
} from '@logto/schemas';
import { type IRouterParamContext } from 'koa-router';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import { isRecord } from '#src/utils/type.js';

import { type WithAuthContext } from './koa-auth/types.js';

export const isScopedManagementApiRequest = ({
  auth,
}: IRouterParamContext & { auth?: WithAuthContext['auth'] }) =>
  Boolean(auth?.isManagementApi && !auth.scopes.has(PredefinedScope.All));

type FieldLocation = { depth: number; key?: string };
type Visit = (
  value: unknown,
  classification: SchemaClassification,
  field: FieldLocation
) => unknown;

const mapRecord = (
  value: Record<string, unknown>,
  map: (entry: unknown, key: string) => unknown
): Record<string, unknown> => {
  const entries = Object.entries(value);
  const mapped = entries.map(([key, entry]) => [key, map(entry, key)] as const);
  return mapped.every(([, entry], index) => Object.is(entry, entries[index]?.[1]))
    ? value
    : Object.fromEntries(mapped);
};

const mapArray = (value: unknown[], map: (entry: unknown, index: number) => unknown) => {
  const mapped = value.map((entry, index) => map(entry, index));
  return mapped.every((entry, index) => Object.is(entry, value[index])) ? value : mapped;
};

const getInnerSchema = (schema: z.ZodTypeAny): z.ZodType | undefined => {
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodReadonly ||
    schema instanceof z.ZodBranded
  ) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- ZodBranded.unwrap is untyped for an unspecified brand.
    return schema.unwrap();
  }

  if (schema instanceof z.ZodDefault || schema instanceof z.ZodCatch) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- These wrappers store the underlying Zod schema in innerType.
    return schema._def.innerType;
  }

  if (schema instanceof z.ZodEffects) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- A Zod effect always has a source schema.
    return schema.innerType();
  }

  if (schema instanceof z.ZodLazy) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- A lazy getter always returns a Zod schema.
    return schema.schema;
  }
};

// The input has already passed the guard. Walk its parsed shape without running refinements or
// transforms for individual branches. Ordinary unions are conservative when shapes overlap.
// eslint-disable-next-line complexity -- Each branch follows the output shape of a Zod combinator.
const visitClassifiedFields = (
  schema: unknown,
  value: unknown,
  visit: Visit,
  field: FieldLocation
): unknown => {
  if (!(schema instanceof z.ZodType) || value === undefined) {
    return value;
  }

  const classification = getSchemaClassification(schema);
  const data = classification ? visit(value, classification, field) : value;
  const source = unwrapClassifiedSchema(schema);

  // Arbitrary JSON schemas do not declare any fields to walk.
  if (source === jsonGuard || source === jsonObjectGuard) {
    return data;
  }

  const inner = getInnerSchema(schema);
  if (inner) {
    return visitClassifiedFields(inner, data, visit, field);
  }

  const visitSameField = (guard: unknown, entry: unknown) =>
    visitClassifiedFields(guard, entry, visit, field);

  if (schema instanceof z.ZodDiscriminatedUnion && isRecord(data)) {
    const options: ReadonlyMap<unknown, z.ZodType> = schema.optionsMap;
    const option = options.get(data[schema.discriminator]);
    return option ? visitSameField(option, data) : data;
  }

  if (schema instanceof z.ZodUnion) {
    const alternatives: unknown = schema.options;
    if (!Array.isArray(alternatives)) {
      return data;
    }

    return alternatives.reduce<unknown>((entry, option) => visitSameField(option, entry), data);
  }

  if (schema instanceof z.ZodIntersection) {
    return visitSameField(schema._def.right, visitSameField(schema._def.left, data));
  }

  if (schema instanceof z.ZodPipeline) {
    return visitSameField(schema._def.out, visitSameField(schema._def.in, data));
  }

  const visitChild = (guard: unknown, entry: unknown, key?: string) =>
    visitClassifiedFields(guard, entry, visit, { depth: field.depth + 1, key });

  if (schema instanceof z.ZodObject && isRecord(data)) {
    const objectShape: unknown = schema.shape;
    return mapRecord(data, (entry, key) =>
      visitChild(
        isRecord(objectShape) && Object.hasOwn(objectShape, key)
          ? objectShape[key]
          : schema._def.catchall,
        entry,
        key
      )
    );
  }

  if (schema instanceof z.ZodRecord && isRecord(data)) {
    return mapRecord(data, (entry, key) => visitChild(schema.valueSchema, entry, key));
  }

  if (schema instanceof z.ZodArray && Array.isArray(data)) {
    return mapArray(data, (entry) => visitChild(schema.element, entry));
  }

  if (schema instanceof z.ZodTuple && Array.isArray(data)) {
    const tupleItems: unknown = schema.items;
    return mapArray(data, (entry, index) => {
      const item: unknown = (Array.isArray(tupleItems) && tupleItems[index]) || schema._def.rest;
      return visitChild(item, entry);
    });
  }

  return data;
};

const maskCredential = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return value && '******';
  }

  if (Array.isArray(value)) {
    return value.length > 0 ? [] : value;
  }

  if (isRecord(value)) {
    return Object.keys(value).length > 0 ? {} : value;
  }

  return value;
};

const assertCapability: Visit = (entry, classification) => {
  if (classification.type === 'code') {
    throw new RequestError(
      { code: 'auth.forbidden', status: 403 },
      { requiredScopes: [PredefinedScope.All] }
    );
  }

  return entry;
};

export const assertManagementApiBodyCapabilities = (schema: z.ZodType, value: unknown): void => {
  visitClassifiedFields(schema, value, assertCapability, { depth: 0 });
};

export const maskManagementApiResponse = <Value>(
  schema: z.ZodType,
  value: Value,
  allowUnmaskedCredentials: readonly string[]
): Value => {
  const mask: Visit = (entry, classification, { depth, key }) => {
    if (
      classification.type !== 'credential' ||
      (depth === 1 && key !== undefined && allowUnmaskedCredentials.includes(key))
    ) {
      return entry;
    }

    if (classification.keyFilter && isRecord(entry)) {
      const matches = classification.keyFilter;
      return mapRecord(entry, (item, name) => (matches(name) ? maskCredential(item) : item));
    }

    return maskCredential(entry);
  };

  // eslint-disable-next-line no-restricted-syntax -- Redactions preserve the wire types of the validated response.
  return visitClassifiedFields(schema, value, mask, { depth: 0 }) as Value;
};
