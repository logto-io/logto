/* eslint-disable max-lines -- Zod-to-OpenAPI converters stay together while grantTtlInDays is dev-feature guarded. */
import { languages, languageTagGuard } from '@logto/language-kit';
import {
  CustomClientMetadataKey,
  customClientMetadataGuard,
  jsonGuard,
  jsonObjectGuard,
  translationGuard,
  unwrapClassifiedSchema,
} from '@logto/schemas';
import type { ValuesOf } from '@silverhand/essentials';
import { conditional, deduplicate } from '@silverhand/essentials';
import type { OpenAPIV3 } from 'openapi-types';
import {
  ZodDiscriminatedUnion,
  type ZodStringDef,
  ZodRecord,
  ZodArray,
  ZodBoolean,
  ZodEffects,
  ZodEnum,
  ZodLiteral,
  ZodNativeEnum,
  ZodNullable,
  ZodNumber,
  ZodObject,
  ZodOptional,
  ZodString,
  ZodUnion,
  ZodUnknown,
  ZodDefault,
  ZodIntersection,
  ZodUndefined,
} from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import { devFeatureSchemaExtension } from '#src/routes/swagger/utils/general.js';

export const translationSchemas: Record<string, OpenAPIV3.SchemaObject> = {
  TranslationObject: {
    type: 'object',
    properties: {
      '[translationKey]': {
        $ref: '#/components/schemas/Translation',
      },
    },
    example: {
      input: {
        username: 'Username',
        password: 'Password',
      },
      action: {
        sign_in: 'Sign In',
        continue: 'Continue',
      },
    },
  },
  Translation: {
    oneOf: [
      {
        type: 'string',
      },
      // {
      //   // This self-reference is OK, but it's not supported by Swagger UI
      //   // See https://github.com/swagger-api/swagger-ui/issues/3325
      //   $ref: '#/components/schemas/TranslationObject',
      // },
    ],
  },
};

export type ZodStringCheck = ValuesOf<ZodStringDef['checks']>;

const zodStringCheckToSwaggerFormat = (zodStringCheck: ZodStringCheck) => {
  const { kind } = zodStringCheck;

  switch (kind) {
    case 'email':
    case 'url':
    case 'uuid':
    case 'cuid':
    case 'regex': {
      return kind;
    }

    case 'min':
    case 'max': {
      // Do nothing here
      return;
    }

    default: {
      throw new RequestError('swagger.invalid_zod_type', zodStringCheck);
    }
  }
};

// https://github.com/colinhacks/zod#strings
const zodStringToSwagger = (zodString: ZodString): OpenAPIV3.SchemaObject => {
  const { checks } = zodString._def;

  const formats = checks
    .map((zodStringCheck) => zodStringCheckToSwaggerFormat(zodStringCheck))
    .filter(Boolean);
  const minLength = checks.find(
    (check): check is { kind: 'min'; value: number } => check.kind === 'min'
  )?.value;
  const maxLength = checks.find(
    (check): check is { kind: 'max'; value: number } => check.kind === 'max'
  )?.value;
  const pattern = checks
    .find((check): check is { kind: 'regex'; regex: RegExp } => check.kind === 'regex')
    ?.regex.toString();

  return {
    type: 'string',
    format: formats.length > 0 ? formats.join(' | ') : undefined,
    minLength,
    maxLength,
    pattern,
  };
};

// https://github.com/colinhacks/zod#literals
const zodLiteralToSwagger = (zodLiteral: ZodLiteral<unknown>): OpenAPIV3.SchemaObject => {
  const { value } = zodLiteral;

  switch (typeof value) {
    case 'boolean': {
      return {
        type: 'boolean',
        format: String(value),
      };
    }

    case 'number': {
      return {
        type: 'number',
        format: String(value),
      };
    }

    case 'string': {
      return {
        type: 'string',
        format: value === '' ? 'empty' : `"${value}"`,
      };
    }

    default: {
      throw new RequestError('swagger.invalid_zod_type', zodLiteral);
    }
  }
};

// Too many zod types :-)
// eslint-disable-next-line complexity
export const zodTypeToSwagger = (
  schema: unknown
): OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject => {
  const config = unwrapClassifiedSchema(schema);

  if (config === jsonObjectGuard) {
    return {
      type: 'object',
      description: 'arbitrary',
      additionalProperties: true,
    };
  }

  if (config === jsonGuard) {
    return {
      type: 'object',
      oneOf: [
        {
          type: 'object',
          description: 'arbitrary JSON object',
          additionalProperties: true,
        },
        {
          type: 'array',
          items: {
            oneOf: [
              { type: 'string' },
              { type: 'number' },
              { type: 'boolean' },
              {
                type: 'string',
                nullable: true,
                description: 'null value',
              },
              {
                type: 'object',
                description: 'arbitrary JSON object',
                additionalProperties: true,
              },
            ],
          },
        },
        { type: 'string' },
        { type: 'number' },
        { type: 'boolean' },
      ],
      nullable: true,
    };
  }

  if (config === translationGuard) {
    return {
      $ref: '#/components/schemas/TranslationObject',
    };
  }

  if (config === languageTagGuard) {
    return {
      type: 'string',
      enum: Object.keys(languages),
    };
  }

  // DEV: Customizable grant TTL per application
  const grantTtlInDaysGuard =
    customClientMetadataGuard.shape[CustomClientMetadataKey.GrantTtlInDays];
  if (config === grantTtlInDaysGuard) {
    const grantTtlSchema: OpenAPIV3.SchemaObject & Record<typeof devFeatureSchemaExtension, true> =
      {
        ...zodTypeToSwagger(grantTtlInDaysGuard._def.innerType),
        [devFeatureSchemaExtension]: true,
      };

    return grantTtlSchema;
  }

  if (config instanceof ZodOptional) {
    return zodTypeToSwagger(config._def.innerType);
  }

  if (config instanceof ZodNullable) {
    const schema = zodTypeToSwagger(config._def.innerType);

    if ('$ref' in schema) {
      return {
        allOf: [schema],
        nullable: true,
      };
    }

    const nullableSchema: OpenAPIV3.SchemaObject = {
      ...schema,
      nullable: true,
    };

    if (!nullableSchema.type && Array.isArray(nullableSchema.oneOf)) {
      const types = nullableSchema.oneOf
        .map((option) =>
          typeof option === 'object' && !('$ref' in option) ? option.type : undefined
        )
        .filter(
          (type): type is OpenAPIV3.NonArraySchemaObjectType =>
            typeof type === 'string' && type !== 'array'
        );

      const uniqueTypes = deduplicate(types);

      if (uniqueTypes.length === 1) {
        // eslint-disable-next-line @silverhand/fp/no-mutation
        nullableSchema.type = uniqueTypes[0];
      }
    }

    return nullableSchema;
  }

  if (config instanceof ZodNativeEnum || config instanceof ZodEnum) {
    return {
      type: 'string',
      // Type from Zod is any
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      enum: Object.values(config.enum),
    };
  }

  if (config instanceof ZodLiteral) {
    return zodLiteralToSwagger(config);
  }

  if (config instanceof ZodUnknown) {
    return { example: {} }; // Any data type
  }

  if (config instanceof ZodUnion || config instanceof ZodDiscriminatedUnion) {
    return {
      // ZodUnion.options type is any
      // eslint-disable-next-line no-restricted-syntax
      oneOf: (config.options as unknown[]).map((option) => zodTypeToSwagger(option)),
    };
  }

  if (config instanceof ZodObject) {
    // Undefined-only properties cannot appear in JSON payloads.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument -- ZodObject exposes its shape as any.
    const entries = Object.entries(config.shape).filter(
      ([, value]) => !(value instanceof ZodUndefined)
    );
    const required = entries
      .filter(([, value]) => !(value instanceof ZodOptional))
      .map(([key]) => key);

    return {
      type: 'object',
      required: conditional(required.length > 0 && required),
      properties: Object.fromEntries(entries.map(([key, value]) => [key, zodTypeToSwagger(value)])),
    };
  }

  if (config instanceof ZodRecord) {
    return {
      type: 'object',
      additionalProperties: zodTypeToSwagger(config.valueSchema),
    };
  }

  if (config instanceof ZodArray) {
    return {
      type: 'array',
      items: zodTypeToSwagger(config._def.type),
    };
  }

  if (config instanceof ZodString) {
    return zodStringToSwagger(config);
  }

  if (config instanceof ZodNumber) {
    return {
      type: 'number',
    };
  }

  if (config instanceof ZodBoolean) {
    return {
      type: 'boolean',
    };
  }

  if (config instanceof ZodRecord) {
    return {
      type: 'object',
      additionalProperties: zodTypeToSwagger(config.valueSchema),
    };
  }

  if (config instanceof ZodEffects) {
    if (config._def.effect.type === 'preprocess' || config._def.effect.type === 'transform') {
      return zodTypeToSwagger(config._def.schema);
    }

    // TO-DO: Improve swagger output for zod schema with refinement (validate through JS functions)
    return {
      type: 'object',
      description: 'Validator function',
      additionalProperties: true,
    };
  }

  if (config instanceof ZodDefault) {
    return {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      default: config._def.defaultValue(),
      ...zodTypeToSwagger(config._def.innerType),
    };
  }

  if (config instanceof ZodIntersection) {
    return {
      allOf: [zodTypeToSwagger(config._def.left), zodTypeToSwagger(config._def.right)],
    };
  }

  throw new RequestError('swagger.invalid_zod_type', config);
};
/* eslint-enable max-lines */
