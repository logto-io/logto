import {
  type CreateSubjectToken,
  ManagementApiScope,
  type Organization,
  type SubjectToken,
  TenantTag,
} from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import Koa from 'koa';
import type Router from 'koa-router';
import Sinon from 'sinon';
import request from 'supertest';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import type { OmitAutoSetFields } from '#src/utils/sql.js';

const { jest } = import.meta;
const { mockEsm, mockEsmWithActual } = createMockUtils(jest);

await mockEsmWithActual('#src/middleware/koa-auth/utils.js', () => ({
  getAdminTenantTokenValidationSet: jest.fn().mockResolvedValue({
    keys: [],
    issuer: ['https://admin.logto.app/oidc'],
  }),
}));

const { jwtVerify } = mockEsm('jose', () => ({
  createLocalJWKSet: jest.fn(),
  jwtVerify: jest.fn(),
}));

const { createRouters } = await import('./init.js');

const buildConcretePath = (layer: Router.Layer): string => {
  const params = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'sample-id']));
  return layer.url(params);
};

const createManagementApp = (tenant: MockTenant) => {
  const managementRouter = createRouters(tenant)[2];
  if (!managementRouter) {
    throw new Error('Expected managementRouter from createRouters()');
  }

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(managementRouter.routes()).use(managementRouter.allowedMethods());

  return { app, managementRouter };
};

const mockM2mTokenWithScope = (scope: string) => {
  jwtVerify.mockImplementation(async () => ({
    payload: {
      iss: mockEnvSet.oidc.issuer,
      sub: 'm2m-app',
      client_id: 'm2m-app',
      scope,
    },
  }));
};

describe('Management API end-to-end scoped M2M admission and route boundaries', () => {
  beforeEach(() => {
    jwtVerify.mockReset();
  });

  it('separates read:users from update:users for retained Dev users', async () => {
    const stub = Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isCloud: true,
      isDevFeaturesEnabled: true,
    });
    try {
      const tenant = new MockTenant(undefined, {
        tenants: {
          findTenantMetadataById: async (id) => ({
            id,
            tag: TenantTag.Development,
            isSuspended: false,
          }),
        },
      });
      const { app } = createManagementApp(tenant);
      const client = request.agent(app.callback()).set('Authorization', 'Bearer scoped_token');
      const path = '/dev-retained-users';
      const userId = 'test-user';

      mockM2mTokenWithScope(ManagementApiScope.ReadUsers);
      await client.get(path).expect(200, { userIds: [] });
      await client.post(path).send({ userId }).expect(403);
      await client.delete(`${path}/${userId}`).expect(403);

      mockM2mTokenWithScope(ManagementApiScope.UpdateUsers);
      await client.get(path).expect(403);
      await client.post(path).send({ userId }).expect(201, { userId });
      await client.delete(`${path}/${userId}`).expect(204);
    } finally {
      stub.restore();
    }
  });

  it('allows standalone `create:subject_tokens` only on POST /subject-tokens and rejects every other mounted route with 403', async () => {
    const insertSubjectToken = jest.fn(
      async (data: OmitAutoSetFields<CreateSubjectToken>): Promise<SubjectToken> => ({
        tenantId: 'default',
        context: {},
        ...data,
        consumedAt: null,
        createdAt: Date.now(),
      })
    );
    const tenant = new MockTenant(undefined, { subjectTokens: { insertSubjectToken } }, undefined, {
      quota: createMockQuotaLibrary(),
    });
    const { app, managementRouter } = createManagementApp(tenant);
    const routeLayers = managementRouter.stack.filter((layer) => layer.methods.length > 0);
    const forbiddenBodyGuard = z.object({
      code: z.literal('auth.forbidden'),
      data: z.object({
        requiredScopes: z.array(z.string()).nonempty(),
      }),
    });

    mockM2mTokenWithScope(ManagementApiScope.CreateSubjectTokens);

    const server = app.listen(0);
    try {
      const client = request(server);

      const allowedResponse = await client
        .post('/subject-tokens')
        .set('Authorization', 'Bearer scoped_token')
        .send({ userId: 'user-1', context: { reason: 'impersonate' } });

      expect(allowedResponse.status).toBe(201);
      expect(insertSubjectToken).toHaveBeenCalledTimes(1);

      const operationsToReject = routeLayers.flatMap((layer) => {
        const concretePath = buildConcretePath(layer);
        return layer.methods
          .filter((method) => !(method === 'POST' && layer.path === '/subject-tokens'))
          .map((method) => ({ concretePath, method }));
      });

      // Sanity check that the sweep exercises the full Management API route table.
      expect(operationsToReject.length).toBeGreaterThan(250);

      for (const { concretePath, method } of operationsToReject) {
        const requestByMethod: Record<string, (() => request.Test) | undefined> = {
          GET: () => client.get(concretePath),
          HEAD: () => client.head(concretePath),
          POST: () => client.post(concretePath),
          PUT: () => client.put(concretePath),
          PATCH: () => client.patch(concretePath),
          DELETE: () => client.delete(concretePath),
        };
        const buildRequest = requestByMethod[method];
        if (!buildRequest) {
          throw new Error(`Unsupported HTTP method in router stack: ${method}`);
        }

        // eslint-disable-next-line no-await-in-loop -- sequential loopback sweep keeps socket count to 1
        const response = await buildRequest().set('Authorization', 'Bearer scoped_token');

        expect(response.status).toBe(403);
        if (method !== 'HEAD') {
          expect(forbiddenBodyGuard.safeParse(response.body).success).toBe(true);
        }
      }
    } finally {
      server.close();
    }
  });

  it('allows `update:organizations` across tenant organizations while rejecting DELETE /organizations/:id with 403', async () => {
    const updateById = jest.fn(
      async (id: string, data: Partial<Organization>): Promise<Organization> => ({
        tenantId: 'default',
        id,
        name: data.name ?? 'Updated',
        description: null,
        customData: {},
        isMfaRequired: false,
        isTrustedDeviceAllowed: false,
        branding: {},
        color: {},
        customCss: null,
        createdAt: Date.now(),
      })
    );
    const deleteById = jest.fn();

    const tenant = new MockTenant(undefined, undefined, undefined, {
      quota: createMockQuotaLibrary(),
    });
    /* eslint-disable @silverhand/fp/no-mutation -- stub SchemaQueries methods on MockTenant */
    tenant.queries.organizations.updateById = updateById;
    tenant.queries.organizations.deleteById = deleteById;
    /* eslint-enable @silverhand/fp/no-mutation */

    const { app } = createManagementApp(tenant);
    mockM2mTokenWithScope(ManagementApiScope.UpdateOrganizations);

    const server = app.listen(0);
    try {
      const client = request(server);

      const patchOrgA = await client
        .patch('/organizations/org-a')
        .set('Authorization', 'Bearer scoped_token')
        .send({ name: 'Org A Updated' });
      expect(patchOrgA.status).toBe(200);
      expect(patchOrgA.body).toMatchObject({ id: 'org-a', name: 'Org A Updated' });

      const patchOrgB = await client
        .patch('/organizations/org-b')
        .set('Authorization', 'Bearer scoped_token')
        .send({ name: 'Org B Updated' });
      expect(patchOrgB.status).toBe(200);
      expect(patchOrgB.body).toMatchObject({ id: 'org-b', name: 'Org B Updated' });

      const deleteOrgA = await client
        .delete('/organizations/org-a')
        .set('Authorization', 'Bearer scoped_token');
      expect(deleteOrgA.status).toBe(403);
      expect(deleteOrgA.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [ManagementApiScope.DeleteOrganizations] },
      });
      expect(deleteById).not.toHaveBeenCalled();
    } finally {
      server.close();
    }
  });
});
