import { httpCodeToMessage } from '@logto/core-kit';
import { PredefinedScope } from '@logto/schemas';
import { deduplicate, conditionalArray } from '@silverhand/essentials';
import type Router from 'koa-router';
import { type IMiddleware } from 'koa-router';
import { type OpenAPIV3 } from 'openapi-types';

import { EnvSet } from '#src/env-set/index.js';
import { captchaTestAuthorizationHeader } from '#src/libraries/sign-in-experience/captcha.js';
import { type WithGuardConfig, isGuardMiddleware } from '#src/middleware/koa-guard.js';
import {
  isManagementApiPermissionMiddleware,
  normalizeManagementApiPermissionPolicy,
} from '#src/middleware/koa-management-api-permission.js';
import { isPaginationMiddleware } from '#src/middleware/koa-pagination.js';
import { zodTypeToSwagger } from '#src/utils/zod.js';

import { buildTag, isManagementApiRouter, normalizePath } from './general.js';
import { buildOperationId, customRoutes, throwByDifference } from './operation-id.js';
import { buildParameters, paginationParameters, searchParameters } from './parameters.js';

const anonymousPaths = new Set<string>([
  '.well-known',
  'authn',
  'swagger.json',
  'status',
  'experience',
]);

const advancedSearchPaths = new Set<string>([
  '/applications',
  '/applications/:applicationId/roles',
  '/resources',
  '/resources/:resourceId/scopes',
  '/roles/:id/applications',
  '/roles/:id/scopes',
  '/roles',
  '/roles/:id/users',
  '/users',
  '/users/:userId/roles',
]);

const buildOperationSecurity = (
  stack: IMiddleware[],
  firstSegment: string | undefined,
  isAuthGuarded: boolean
): OpenAPIV3.SecurityRequirementObject[] | undefined => {
  if (firstSegment && anonymousPaths.has(firstSegment)) {
    return [];
  }

  if (!isAuthGuarded) {
    return;
  }

  const permissionMiddleware = stack.find((function_) =>
    isManagementApiPermissionMiddleware(function_)
  );

  if (!permissionMiddleware) {
    return;
  }

  const normalizedAlternatives = normalizeManagementApiPermissionPolicy(
    permissionMiddleware.policy
  );
  const includesAll = normalizedAlternatives.some(
    (scopes) => scopes.length === 1 && scopes[0] === PredefinedScope.All
  );

  // `PredefinedScope.All` satisfies every Management API policy; when a route requires only `all`,
  // leave `security` undefined so it inherits the document-level `[{ OAuth2: ['all'] }]`.
  if (includesAll && normalizedAlternatives.length === 1) {
    return;
  }

  return [
    ...normalizedAlternatives.map((scopes) => ({ OAuth2: [...scopes] })),
    ...(includesAll ? [] : [{ OAuth2: [PredefinedScope.All] }]),
  ];
};

// eslint-disable-next-line complexity
const buildOperation = (
  method: OpenAPIV3.HttpMethods,
  stack: IMiddleware[],
  path: string,
  isAuthGuarded: boolean
): OpenAPIV3.OperationObject => {
  const guard = stack.find((function_): function_ is WithGuardConfig<IMiddleware> =>
    isGuardMiddleware(function_)
  );
  const { params, query, body, response, responseForOpenApi, status } = guard?.config ?? {};

  const pathParameters = buildParameters(params, 'path', path);

  const hasPagination = stack.some((function_) => isPaginationMiddleware(function_));

  const queryParameters = [
    ...buildParameters(query, 'query'),
    ...(hasPagination ? paginationParameters : []),
    ...(advancedSearchPaths.has(path) && method === 'get' ? [searchParameters] : []),
  ];

  const requestBody = body && {
    required: true,
    content: {
      'application/json': {
        schema: zodTypeToSwagger(body),
      },
    },
  };

  const hasInputGuard = Boolean(params ?? query ?? body);
  const documentedResponse = responseForOpenApi ?? response;

  const responses: OpenAPIV3.ResponsesObject = Object.fromEntries(
    deduplicate(
      conditionalArray(status ?? 200, hasInputGuard && 400, isAuthGuarded && [401, 403])
    ).map<[number, OpenAPIV3.ResponseObject]>((status) => {
      const description = httpCodeToMessage[status];

      if (!description) {
        throw new Error(`Invalid status code ${status}.`);
      }

      if (status === 200 || status === 201 || (status === 202 && Boolean(documentedResponse))) {
        return [
          status,
          {
            description,
            content: {
              'application/json': {
                schema: documentedResponse && zodTypeToSwagger(documentedResponse),
              },
            },
          },
        ];
      }

      return [status, { description }];
    })
  );

  const [firstSegment] = path.split('/').slice(1);

  return {
    operationId: buildOperationId(method, path),
    tags: [buildTag(path)],
    parameters: [...pathParameters, ...queryParameters],
    requestBody,
    responses,
    security: buildOperationSecurity(stack, firstSegment, isAuthGuarded),
  };
};

type RouteObject = {
  path: string;
  method: OpenAPIV3.HttpMethods;
  operation: OpenAPIV3.OperationObject;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type UnknownRouter = Router<unknown, any>;

type Options = {
  guardCustomRoutes?: boolean;
  excludedCustomRoutes?: readonly string[];
};

export const buildRouterObjects = <T extends UnknownRouter>(routers: T[], options?: Options) => {
  /**
   * A set to store all custom routes that have been built.
   * @see {@link customRoutes}
   */
  const builtCustomRoutes = new Set<string>();

  const routes = routers.flatMap<RouteObject>((router) => {
    const isAuthGuarded = isManagementApiRouter(router);

    return (
      router.stack
        // Filter out universal routes (mostly like a proxy route to withtyped)
        .filter(({ path }) => !path.includes('.*'))
        .flatMap<RouteObject>(({ path: routerPath, stack, methods }) =>
          methods
            .map((method) => method.toLowerCase())
            // There is no need to show the HEAD method.
            .filter((method): method is OpenAPIV3.HttpMethods => method !== 'head')
            .map((httpMethod) => {
              const path = normalizePath(routerPath);
              const operation = buildOperation(httpMethod, stack, routerPath, isAuthGuarded);

              if (options?.guardCustomRoutes && customRoutes[`${httpMethod} ${routerPath}`]) {
                builtCustomRoutes.add(`${httpMethod} ${routerPath}`);
              }

              return {
                path,
                method: httpMethod,
                operation,
              };
            })
        )
    );
  });

  // Ensure all custom routes are built.
  if (options?.guardCustomRoutes) {
    throwByDifference(builtCustomRoutes, options.excludedCustomRoutes);
  }

  return routes;
};

export const groupRoutesByPath = (routes: RouteObject[]) => {
  const pathMap = new Map<string, OpenAPIV3.PathItemObject>();
  const tags = new Set<string>();

  // Group routes by path
  for (const { path, method, operation } of routes) {
    if (operation.tags) {
      // Collect all tags for sorting
      for (const tag of operation.tags) {
        tags.add(tag);
      }
    }
    pathMap.set(path, { ...pathMap.get(path), [method]: operation });
  }

  return { pathMap, tags };
};

/** Document the smoke test header only on the configured origin. */
export const buildPaths = (
  pathMap: Map<string, OpenAPIV3.PathItemObject>,
  origin: string | undefined
) => {
  if (!origin || origin !== EnvSet.smokeTestTrust?.origin) {
    return Object.fromEntries(pathMap);
  }

  const paths = new Map(pathMap);
  const parameter: OpenAPIV3.ParameterObject = {
    name: captchaTestAuthorizationHeader,
    in: 'header',
    schema: { type: 'string', format: 'jwt' },
    description:
      'GitHub Actions OIDC token from the trusted workflow, run directly or by an allowed caller on the same branch. Send it on both the settings and interaction requests to use Turnstile test keys. Missing or invalid tokens leave the configured keys in use.',
  };
  for (const [path, method] of [
    ['/api/.well-known/sign-in-exp', 'get'],
    ['/api/.well-known/experience', 'get'],
    ['/api/experience', 'put'],
  ] as const) {
    const item = paths.get(path);
    const operation = item?.[method];
    if (operation) {
      paths.set(path, {
        ...item,
        [method]: { ...operation, parameters: [...(operation.parameters ?? []), parameter] },
      });
    }
  }
  return Object.fromEntries(paths);
};
