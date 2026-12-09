import {
  getManagementApiResourceIndicator,
  PredefinedScope,
  RoleType,
  type OrganizationRole,
  type Resource,
  type Scope,
} from '@logto/schemas';
import { createMockQueryResult } from '@silverhand/slonik';

import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { koaManagementApiHooks } from '#src/middleware/koa-management-api-hooks.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import organizationRoleRoutes from './index.js';

const { jest } = import.meta;

const managementApiResource: Resource = {
  tenantId: 'default',
  id: 'mapi-resource-id',
  name: 'Logto Management API',
  indicator: getManagementApiResourceIndicator('default'),
  isDefault: false,
  accessTokenTtl: 3600,
};

const customerApiResource: Resource = {
  tenantId: 'default',
  id: 'customer-resource-id',
  name: 'Customer API',
  indicator: 'https://api.example.com',
  isDefault: false,
  accessTokenTtl: 3600,
};

const managementApiAllScope: Scope = {
  tenantId: 'default',
  id: 'mapi-all-scope-id',
  name: PredefinedScope.All,
  description: 'Default Management API scope',
  resourceId: managementApiResource.id,
  createdAt: 0,
};

const customerAllScope: Scope = {
  tenantId: 'default',
  id: 'customer-all-scope-id',
  name: 'all',
  description: 'Same-named scope on customer API',
  resourceId: customerApiResource.id,
  createdAt: 0,
};

const mockRole: OrganizationRole = {
  tenantId: 'default',
  id: 'org-role-id',
  name: 'org-role',
  description: null,
  type: RoleType.User,
};

describe('organization role Management API scope boundary', () => {
  const scopesById = new Map<string, Scope>([
    [managementApiAllScope.id, managementApiAllScope],
    [customerAllScope.id, customerAllScope],
  ]);
  const resourcesById = new Map<string, Resource>([
    [managementApiResource.id, managementApiResource],
    [customerApiResource.id, customerApiResource],
  ]);

  const findScopesByIds = jest.fn(async (ids: string[]) =>
    ids.map((id) => scopesById.get(id)).filter((scope): scope is Scope => scope !== undefined)
  );
  const findResourcesByIds = jest.fn(async (ids: string[]) =>
    ids
      .map((id) => resourcesById.get(id))
      .filter((resource): resource is Resource => resource !== undefined)
  );
  const createRoleWithScopes = jest.fn(async () => mockRole);
  const insertResourceScopes = jest.fn(async () => createMockQueryResult([]));
  const replaceResourceScopes = jest.fn(async () => {
    // No-op stub
  });
  const deleteResourceScope = jest.fn(async () => {
    // No-op stub
  });

  const tenant = new MockTenant(undefined, {
    scopes: { findScopesByIds },
    resources: { findResourcesByIds },
  });
  /* eslint-disable @silverhand/fp/no-mutation -- stub organization role mutation queries */
  tenant.queries.organizations.createRoleWithScopes = createRoleWithScopes;
  tenant.queries.organizations.relations.rolesResourceScopes.insert = insertResourceScopes;
  tenant.queries.organizations.relations.rolesResourceScopes.replace = replaceResourceScopes;
  tenant.queries.organizations.relations.rolesResourceScopes.delete = deleteResourceScope;
  /* eslint-enable @silverhand/fp/no-mutation */

  const requester = createRequester({
    authedRoutes: (router, tenantContext) => {
      router.use(koaManagementApiHooks(tenantContext.libraries.hooks));
      organizationRoleRoutes(router, tenantContext);
    },
    middlewares: [koaI18next(), koaErrorHandler()],
    tenantContext: tenant,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([RoleType.User, RoleType.MachineToMachine])(
    'rejects creating a %s organization role with Management API resourceScopeIds (422)',
    async (type) => {
      const response = await requester.post('/organization-roles').send({
        name: `role-${type}`,
        type,
        resourceScopeIds: [customerAllScope.id, managementApiAllScope.id],
      });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });
      expect(createRoleWithScopes).not.toHaveBeenCalled();
    }
  );

  it('allows creating an organization role with a same-named scope on a customer API resource', async () => {
    const response = await requester.post('/organization-roles').send({
      name: 'customer-api-role',
      type: RoleType.MachineToMachine,
      resourceScopeIds: [customerAllScope.id],
    });

    expect(response.status).toBe(201);
    expect(createRoleWithScopes).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'customer-api-role', type: RoleType.MachineToMachine }),
      [],
      [customerAllScope.id]
    );
  });

  it('rejects POST /organization-roles/:id/resource-scopes when Management API scope is included (422)', async () => {
    const response = await requester
      .post(`/organization-roles/${mockRole.id}/resource-scopes`)
      .send({
        scopeIds: [managementApiAllScope.id],
      });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({
      code: 'role.management_api_scopes_not_assignable_to_organization_role',
    });
    expect(insertResourceScopes).not.toHaveBeenCalled();
  });

  it('rejects PUT /organization-roles/:id/resource-scopes when Management API scope is included (422)', async () => {
    const response = await requester
      .put(`/organization-roles/${mockRole.id}/resource-scopes`)
      .send({
        scopeIds: [customerAllScope.id, managementApiAllScope.id],
      });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({
      code: 'role.management_api_scopes_not_assignable_to_organization_role',
    });
    expect(replaceResourceScopes).not.toHaveBeenCalled();
  });

  it('allows POST/PUT for customer API scopes and DELETE for legacy Management API scopes', async () => {
    const postResponse = await requester
      .post(`/organization-roles/${mockRole.id}/resource-scopes`)
      .send({ scopeIds: [customerAllScope.id] });
    expect(postResponse.status).toBe(201);
    expect(insertResourceScopes).toHaveBeenCalledWith({
      organizationRoleId: mockRole.id,
      scopeId: customerAllScope.id,
    });

    const putResponse = await requester
      .put(`/organization-roles/${mockRole.id}/resource-scopes`)
      .send({ scopeIds: [customerAllScope.id] });
    expect(putResponse.status).toBe(204);
    expect(replaceResourceScopes).toHaveBeenCalledWith(mockRole.id, [customerAllScope.id]);

    const deleteResponse = await requester.delete(
      `/organization-roles/${mockRole.id}/resource-scopes/${managementApiAllScope.id}`
    );
    expect(deleteResponse.status).toBe(204);
    expect(deleteResourceScope).toHaveBeenCalledWith({
      organizationRoleId: mockRole.id,
      scopeId: managementApiAllScope.id,
    });
  });
});
