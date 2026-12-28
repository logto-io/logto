import {
  type ApplicationUserConsentOrganization,
  ApplicationType,
  defaultTenantId,
  type Organization,
} from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import {
  postApplicationUserConsentOrganization,
  getApplicationUserConsentOrganization,
  putApplicationUserConsentOrganization,
  deleteApplicationUserConsentOrganization,
} from '#src/api/application-user-consent-organization.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplication, deleteApplication } from '#src/api/application.js';
import { OrganizationScopeApi } from '#src/api/organization-scope.js';
import { OrganizationApi } from '#src/api/organization.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { createScope } from '#src/api/scope.js';
import { expectRejects } from '#src/helpers/index.js';
import { UserApiTest } from '#src/helpers/user.js';
import { generateResourceIndicator, generateResourceName, generateScopeName } from '#src/utils.js';

const testPrefix = 'application-user-consent-organization';

describe('assign user consent organizations to application', () => {
  const applicationIds = new Map<string, string>();
  const organizations = new Map<string, Organization>();
  const userIds = new Map<string, string>();

  const userApiTest = new UserApiTest();
  const organizationApi = new OrganizationApi();

  beforeAll(async () => {
    const [firstPartyApp, thirdPartyApp] = await Promise.all([
      createApplication('first-party-application', ApplicationType.SPA),
      createApplication('third-party-application', ApplicationType.Traditional, {
        isThirdParty: true,
      }),
    ]);

    applicationIds.set('firstPartyApp', firstPartyApp.id);
    applicationIds.set('thirdPartyApp', thirdPartyApp.id);

    const [adminOrganization, guestOrganization] = await Promise.all([
      organizationApi.create({
        name: `${testPrefix}:admin-organization`,
      }),
      organizationApi.create({
        name: `${testPrefix}:guest-organization`,
      }),
    ]);

    organizations.set('adminOrganization', adminOrganization);
    organizations.set('guestOrganization', guestOrganization);

    const [adminUser, guestUser] = await Promise.all([
      userApiTest.create({ name: `${testPrefix}:admin-user` }),
      userApiTest.create({ name: `${testPrefix}:guest-user` }),
    ]);

    userIds.set('adminUser', adminUser.id);
    userIds.set('guestUser', guestUser.id);

    await Promise.all([
      organizationApi.addUsers(adminOrganization.id, [adminUser.id]),
      organizationApi.addUsers(guestOrganization.id, [adminUser.id, guestUser.id]),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      ...Array.from(applicationIds.values()).map(async (applicationId) =>
        deleteApplication(applicationId)
      ),
      ...Array.from(organizations.values()).map(async ({ id }) => organizationApi.delete(id)),
      userApiTest.cleanUp(),
    ]);
  });

  describe('assign user consent organizations to application', () => {
    it('should throw 404 if application not found', async () => {
      await expectRejects(
        postApplicationUserConsentOrganization('not-found', userIds.get('adminUser')!, {
          organizationIds: [],
        }),
        {
          code: 'entity.not_exists_with_id',
          status: 404,
        }
      );
    });

    it('should throw 404 if user not found', async () => {
      await expectRejects(
        postApplicationUserConsentOrganization(applicationIds.get('thirdPartyApp')!, 'not-found', {
          organizationIds: [],
        }),
        {
          code: 'entity.not_found',
          status: 404,
        }
      );
    });

    it('should throw 422 if application is not third-party', async () => {
      await expectRejects(
        postApplicationUserConsentOrganization(
          applicationIds.get('firstPartyApp')!,
          userIds.get('adminUser')!,
          {
            organizationIds: [],
          }
        ),
        {
          code: 'application.third_party_application_only',
          status: 422,
        }
      );
    });

    it('should throw 422 if user is not a member of the organization', async () => {
      await expectRejects(
        postApplicationUserConsentOrganization(
          applicationIds.get('thirdPartyApp')!,
          userIds.get('guestUser')!,
          {
            organizationIds: [organizations.get('adminOrganization')!.id],
          }
        ),
        {
          code: 'organization.require_membership',
          status: 422,
        }
      );
    });

    it('should assign user consent organizations to application', async () => {
      const applicationId = applicationIds.get('thirdPartyApp')!;
      const adminUser = userIds.get('adminUser')!;
      const adminOrganization = organizations.get('adminOrganization')!;
      const guestOrganization = organizations.get('guestOrganization')!;

      await postApplicationUserConsentOrganization(applicationId, adminUser, {
        organizationIds: [adminOrganization.id, guestOrganization.id],
      });

      const { organizations: consentOrganizations } = await getApplicationUserConsentOrganization(
        applicationId,
        adminUser
      );

      expect(consentOrganizations).toHaveLength(2);
      expect(consentOrganizations.find(({ id }) => id === adminOrganization.id)).toMatchObject(
        adminOrganization
      );
      expect(consentOrganizations.find(({ id }) => id === guestOrganization.id)).toMatchObject(
        guestOrganization
      );
    });

    it('should update user consent organizations to application', async () => {
      const applicationId = applicationIds.get('thirdPartyApp')!;
      const adminUser = userIds.get('adminUser')!;
      const adminOrganization = organizations.get('adminOrganization')!;

      await putApplicationUserConsentOrganization(applicationId, adminUser, {
        organizationIds: [adminOrganization.id],
      });

      const { organizations: consentOrganizations } = await getApplicationUserConsentOrganization(
        applicationId,
        adminUser
      );

      expect(consentOrganizations).toHaveLength(1);
      expect(consentOrganizations.find(({ id }) => id === adminOrganization.id)).toMatchObject(
        adminOrganization
      );
    });

    it('should delete user consent organizations to application', async () => {
      const applicationId = applicationIds.get('thirdPartyApp')!;
      const adminUser = userIds.get('adminUser')!;

      await putApplicationUserConsentOrganization(applicationId, adminUser, {
        organizationIds: [],
      });

      const { organizations: consentOrganizations } = await getApplicationUserConsentOrganization(
        applicationId,
        adminUser
      );

      expect(consentOrganizations).toHaveLength(0);
    });

    it('should delete a user consent organization to application by id', async () => {
      const applicationId = applicationIds.get('thirdPartyApp')!;
      const guestUser = userIds.get('guestUser')!;
      const guestOrganization = organizations.get('guestOrganization')!;

      await postApplicationUserConsentOrganization(applicationId, guestUser, {
        organizationIds: [guestOrganization.id],
      });

      const { organizations: consentOrganizations } = await getApplicationUserConsentOrganization(
        applicationId,
        guestUser
      );

      expect(consentOrganizations).toHaveLength(1);

      await deleteApplicationUserConsentOrganization(
        applicationId,
        guestUser,
        guestOrganization.id
      );

      const { organizations: consentOrganizationsAfterDelete } =
        await getApplicationUserConsentOrganization(applicationId, guestUser);

      expect(consentOrganizationsAfterDelete).toHaveLength(0);
    });
  });

  describe('organization consent scope columns persistence', () => {
    /* eslint-disable @silverhand/fp/no-let -- pool handle assigned in beforeAll */
    let pool: DatabasePool;
    /* eslint-enable @silverhand/fp/no-let */

    const findConsentRow = async (applicationId: string, userId: string, organizationId: string) =>
      pool.maybeOne<
        Pick<ApplicationUserConsentOrganization, 'resourceScopes' | 'organizationScopes'>
      >(sql`
        select resource_scopes, organization_scopes
        from application_user_consent_organizations
        where tenant_id = ${defaultTenantId}
          and application_id = ${applicationId}
          and user_id = ${userId}
          and organization_id = ${organizationId}
      `);

    beforeAll(async () => {
      /* eslint-disable @silverhand/fp/no-mutation -- pool handle assigned in beforeAll */
      pool = await createPool(assertEnv('DB_URL'), {
        interceptors: createInterceptorsPreset(),
      });
      /* eslint-enable @silverhand/fp/no-mutation */
    });

    afterAll(async () => {
      await pool.end();
    });

    it('populates empty [] and {} when the app has no enabled org-level consent scopes', async () => {
      const app = await createApplication(
        `${testPrefix}:empty-scopes-app`,
        ApplicationType.Traditional,
        {
          isThirdParty: true,
        }
      );
      const adminUser = userIds.get('adminUser')!;
      const adminOrg = organizations.get('adminOrganization')!;
      const guestOrg = organizations.get('guestOrganization')!;

      try {
        await postApplicationUserConsentOrganization(app.id, adminUser, {
          organizationIds: [adminOrg.id],
        });

        await expect(findConsentRow(app.id, adminUser, adminOrg.id)).resolves.toEqual({
          organizationScopes: [],
          resourceScopes: {},
        });

        await putApplicationUserConsentOrganization(app.id, adminUser, {
          organizationIds: [guestOrg.id],
        });

        await expect(findConsentRow(app.id, adminUser, adminOrg.id)).resolves.toBeNull();
        await expect(findConsentRow(app.id, adminUser, guestOrg.id)).resolves.toEqual({
          organizationScopes: [],
          resourceScopes: {},
        });
      } finally {
        await deleteApplication(app.id);
      }
    });

    it('populates enabled org-level scopes on POST and preserves scopes on retained orgs on PUT', async () => {
      const app = await createApplication(
        `${testPrefix}:configured-scopes-app`,
        ApplicationType.Traditional,
        { isThirdParty: true }
      );
      const organizationScopeApi = new OrganizationScopeApi();
      const [orgScope1, orgScope2] = await Promise.all([
        organizationScopeApi.create({ name: generateScopeName() }),
        organizationScopeApi.create({ name: generateScopeName() }),
      ]);
      const resource = await createResource(generateResourceName(), generateResourceIndicator());
      const [orgResourceScope1, orgResourceScope2, personalOnlyScope] = await Promise.all([
        createScope(resource.id, generateScopeName()),
        createScope(resource.id, generateScopeName()),
        createScope(resource.id, generateScopeName()),
      ]);
      const thirdOrg = await organizationApi.create({
        name: `${testPrefix}:third-organization`,
      });
      const adminUser = userIds.get('adminUser')!;
      const adminOrg = organizations.get('adminOrganization')!;
      const guestOrg = organizations.get('guestOrganization')!;
      await organizationApi.addUsers(thirdOrg.id, [adminUser]);

      try {
        // Configure initial org-level scopes plus a personal-only resource scope (which must be excluded).
        await assignUserConsentScopes(app.id, {
          organizationScopes: [orgScope1.id],
          organizationResourceScopes: [orgResourceScope1.id],
          resourceScopes: [personalOnlyScope.id],
        });

        await postApplicationUserConsentOrganization(app.id, adminUser, {
          organizationIds: [adminOrg.id, guestOrg.id],
        });

        const expectedInitial = {
          organizationScopes: [orgScope1.name],
          resourceScopes: { [resource.indicator]: [orgResourceScope1.name] },
        };

        await expect(findConsentRow(app.id, adminUser, adminOrg.id)).resolves.toEqual(
          expectedInitial
        );
        await expect(findConsentRow(app.id, adminUser, guestOrg.id)).resolves.toEqual(
          expectedInitial
        );

        // Expand app-enabled org-level scopes, then replace [adminOrg, guestOrg] with [adminOrg, thirdOrg].
        await assignUserConsentScopes(app.id, {
          organizationScopes: [orgScope2.id],
          organizationResourceScopes: [orgResourceScope2.id],
        });

        await putApplicationUserConsentOrganization(app.id, adminUser, {
          organizationIds: [adminOrg.id, thirdOrg.id],
        });

        // Removed org is deleted.
        await expect(findConsentRow(app.id, adminUser, guestOrg.id)).resolves.toBeNull();

        // Retained org preserves its previously stored scopes untouched.
        await expect(findConsentRow(app.id, adminUser, adminOrg.id)).resolves.toEqual(
          expectedInitial
        );

        // Newly added org receives the app's currently enabled org-level scopes.
        const thirdOrgRow = await findConsentRow(app.id, adminUser, thirdOrg.id);
        expect(thirdOrgRow?.organizationScopes).toHaveLength(2);
        expect(thirdOrgRow?.organizationScopes).toEqual(
          expect.arrayContaining([orgScope1.name, orgScope2.name])
        );
        expect(Object.keys(thirdOrgRow?.resourceScopes ?? {})).toEqual([resource.indicator]);
        expect(thirdOrgRow?.resourceScopes?.[resource.indicator]).toHaveLength(2);
        expect(thirdOrgRow?.resourceScopes?.[resource.indicator]).toEqual(
          expect.arrayContaining([orgResourceScope1.name, orgResourceScope2.name])
        );
      } finally {
        await Promise.all([
          deleteApplication(app.id),
          organizationApi.delete(thirdOrg.id),
          organizationScopeApi.delete(orgScope1.id),
          organizationScopeApi.delete(orgScope2.id),
          deleteResource(resource.id),
        ]);
      }
    });

    it('PUT preserves empty scopes on retained organizations and populates new ones', async () => {
      const app = await createApplication(
        `${testPrefix}:retained-empty-scopes-app`,
        ApplicationType.Traditional,
        { isThirdParty: true }
      );
      const organizationScopeApi = new OrganizationScopeApi();
      const organizationScope = await organizationScopeApi.create({ name: generateScopeName() });
      const resource = await createResource();
      const adminUser = userIds.get('adminUser')!;
      const adminOrg = organizations.get('adminOrganization')!;
      const guestOrg = organizations.get('guestOrganization')!;

      try {
        const organizationResourceScope = await createScope(resource.id);
        await postApplicationUserConsentOrganization(app.id, adminUser, {
          organizationIds: [adminOrg.id],
        });

        await assignUserConsentScopes(app.id, {
          organizationScopes: [organizationScope.id],
          organizationResourceScopes: [organizationResourceScope.id],
        });

        await putApplicationUserConsentOrganization(app.id, adminUser, {
          organizationIds: [adminOrg.id, guestOrg.id],
        });

        await expect(findConsentRow(app.id, adminUser, adminOrg.id)).resolves.toEqual({
          resourceScopes: {},
          organizationScopes: [],
        });
        await expect(findConsentRow(app.id, adminUser, guestOrg.id)).resolves.toEqual({
          resourceScopes: { [resource.indicator]: [organizationResourceScope.name] },
          organizationScopes: [organizationScope.name],
        });
      } finally {
        await Promise.all([
          deleteApplication(app.id),
          organizationScopeApi.delete(organizationScope.id),
          deleteResource(resource.id),
        ]);
      }
    });
  });
});
