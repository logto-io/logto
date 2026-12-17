import { ManagementApiScope, managementApiScopeCatalog, PredefinedScope } from '@logto/schemas';
import Router from 'koa-router';

import koaAuth, { type WithAuthContext } from '#src/middleware/koa-auth/index.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';

import { buildManagementApiBaseDocument } from './documents.js';
import { buildRouterObjects, groupRoutesByPath } from './operation.js';

describe('Management API OpenAPI security generation', () => {
  it('lists built-in Management API scopes and generates per-operation security requirements', () => {
    const managementRouter = new Router<unknown, WithAuthContext>();
    managementRouter.use(
      koaAuth(mockEnvSet, 'https://default.logto.app/api', { isManagementApi: true })
    );
    managementRouter.get(
      '/users',
      koaManagementApiPermission(ManagementApiScope.ReadUsers),
      () => ({})
    );
    managementRouter.get(
      '/organizations/:id/users',
      koaManagementApiPermission({
        anyOf: [
          ManagementApiScope.ReadOrganizations,
          [ManagementApiScope.ReadUsers, ManagementApiScope.ReadRoles],
        ],
      }),
      () => ({})
    );
    managementRouter.get('/all-only', koaManagementApiPermission(PredefinedScope.All), () => ({}));
    managementRouter.post('/undeclared', () => ({}));

    const anonymousRouter = new Router();
    anonymousRouter.get('/status', () => ({}));

    const routes = buildRouterObjects([managementRouter, anonymousRouter]);
    const { pathMap, tags } = groupRoutesByPath(routes);
    const document = buildManagementApiBaseDocument(pathMap, tags, 'https://logto.test');

    expect(document.security).toEqual([{ OAuth2: [PredefinedScope.All] }]);
    expect(document.components?.securitySchemes?.OAuth2).toMatchObject({
      type: 'oauth2',
      flows: {
        clientCredentials: {
          tokenUrl: '/oidc/token',
          scopes: {
            [PredefinedScope.All]: 'All scopes',
            ...Object.fromEntries(
              managementApiScopeCatalog.map(({ name, description }) => [name, description])
            ),
          },
        },
      },
    });

    expect(document.paths['/api/users']?.get?.security).toEqual([
      { OAuth2: [ManagementApiScope.ReadUsers] },
      { OAuth2: [PredefinedScope.All] },
    ]);
    expect(document.paths['/api/organizations/{id}/users']?.get?.security).toEqual([
      { OAuth2: [ManagementApiScope.ReadOrganizations] },
      { OAuth2: [ManagementApiScope.ReadUsers, ManagementApiScope.ReadRoles] },
      { OAuth2: [PredefinedScope.All] },
    ]);
    expect(document.paths['/api/all-only']?.get?.security).toBeUndefined();
    expect(document.paths['/api/undeclared']?.post?.security).toBeUndefined();
    expect(document.paths['/api/status']?.get?.security).toEqual([]);
  });
});
