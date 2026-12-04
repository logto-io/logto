import assert from 'node:assert';

import { ApplicationType, isManagementApi, RoleType } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { HTTPError } from 'ky';

import { oidcApi } from '#src/api/api.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { getResources } from '#src/api/resource.js';
import { getScopes } from '#src/api/scope.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { ScopeApiTest } from '#src/helpers/resource.js';

const randomId = () => generateStandardId(4);

describe('organization role Management API boundary', () => {
  const organizationApi = new OrganizationApiTest();
  const scopeApi = new ScopeApiTest();

  beforeAll(async () => {
    await scopeApi.initResource();
  });

  afterAll(async () => {
    await Promise.all([organizationApi.cleanUp(), scopeApi.cleanUp()]);
  });

  afterEach(async () => {
    await organizationApi.roleApi.cleanUp();
  });

  it('rejects assigning Management API scopes to organization roles while allowing same-named customer API scopes', async () => {
    const resources = await getResources();
    const managementApiResource = resources.find(({ indicator }) => isManagementApi(indicator));
    assert(managementApiResource, 'Expected tenant Management API resource');
    const managementApiScopes = await getScopes(managementApiResource.id);
    const managementApiAllScope = managementApiScopes.find(({ name }) => name === 'all');
    assert(managementApiAllScope, 'Expected Management API `all` scope');

    const customerAllScope = await scopeApi.create({ name: 'all' });

    for (const type of [RoleType.User, RoleType.MachineToMachine]) {
      const name = 'test' + randomId();
      // eslint-disable-next-line no-await-in-loop -- sequential API assertions per role type
      const createError: unknown = await organizationApi.roleApi
        .create({
          name,
          type,
          resourceScopeIds: [managementApiAllScope.id],
        })
        .catch((error: unknown) => error);

      assert(createError instanceof HTTPError);
      expect(createError.response.status).toBe(422);
      // eslint-disable-next-line no-await-in-loop -- read JSON error body per role type
      expect(await createError.response.json()).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });

      // eslint-disable-next-line no-await-in-loop -- sequential role creation per role type
      const role = await organizationApi.roleApi.create({
        name,
        type,
        resourceScopeIds: [customerAllScope.id],
      });

      // eslint-disable-next-line no-await-in-loop -- sequential scope assignment test
      const addError: unknown = await organizationApi.roleApi
        .addResourceScopes(role.id, [managementApiAllScope.id])
        .catch((error: unknown) => error);
      assert(addError instanceof HTTPError);
      expect(addError.response.status).toBe(422);
      // eslint-disable-next-line no-await-in-loop -- read JSON error body
      expect(await addError.response.json()).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });

      // eslint-disable-next-line no-await-in-loop -- sequential scope replacement test
      const replaceError: unknown = await organizationApi.roleApi
        .replaceResourceScopes(role.id, [customerAllScope.id, managementApiAllScope.id])
        .catch((error: unknown) => error);
      assert(replaceError instanceof HTTPError);
      expect(replaceError.response.status).toBe(422);
      // eslint-disable-next-line no-await-in-loop -- read JSON error body
      expect(await replaceError.response.json()).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });
    }
  });

  it('cannot mint a Management API token via client_credentials with organization_id', async () => {
    const resources = await getResources();
    const managementApiResource = resources.find(({ indicator }) => isManagementApi(indicator));
    assert(managementApiResource, 'Expected tenant Management API resource');

    const organization = await organizationApi.create({ name: 'test-org-' + randomId() });
    const app = await createApplicationWithSecret(
      'test-m2m-' + randomId(),
      ApplicationType.MachineToMachine
    );

    try {
      await organizationApi.applications.add(organization.id, [app.id]);

      const error: unknown = await oidcApi
        .post('token', {
          body: new URLSearchParams({
            client_id: app.id,
            client_secret: app.secret,
            grant_type: 'client_credentials',
            resource: managementApiResource.indicator,
            organization_id: organization.id,
            scope: 'all',
          }),
        })
        .catch((error_: unknown) => error_);

      assert(error instanceof HTTPError);
      expect(error.response.status).toBe(400);
    } finally {
      await deleteApplication(app.id);
    }
  });
});
