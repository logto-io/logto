import { ZodType, type ZodTypeDef } from 'zod';

export type SchemaClassification =
  | {
      type: 'credential';
      /** Redact only matching values in a string-keyed object. */
      keyFilter?: (key: string) => boolean;
      /** Reserved for a future Management API credential scope. */
      unmaskScope?: string;
    }
  | { type: 'code' };

const classifications = new WeakMap<
  object,
  { source: ZodType; classification: SchemaClassification }
>();

/** Classify a field without changing the validation or marking other uses of the same guard. */
export const classify = <Schema extends ZodType>(
  schema: Schema,
  classification: SchemaClassification
): Schema => {
  // eslint-disable-next-line no-restricted-syntax -- Zod 3 schemas reconstruct from their own definition and bind their methods to the new instance.
  const Constructor = schema.constructor as new (definition: ZodTypeDef) => Schema;
  const classified = new Constructor(schema._def);
  classifications.set(classified, {
    source: classifications.get(schema)?.source ?? schema,
    classification,
  });
  return classified;
};

export const getSchemaClassification = (schema: object): SchemaClassification | undefined =>
  classifications.get(schema)?.classification;

/** Recover the guard's identity for consumers that recognize shared guards by reference. */
export const unwrapClassifiedSchema = (schema: unknown): unknown =>
  schema instanceof ZodType ? (classifications.get(schema)?.source ?? schema) : schema;
