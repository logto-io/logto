import {
  ApplicationType,
  defaultTenantId,
  ManagementApiScope,
  PredefinedScope,
  type AccountCenter,
  type Organization,
  type Scope,
  type SignInExperience,
} from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { getAccountCenter, updateAccountCenter } from '#src/api/account-center.js';
import { authedAdminApi } from '#src/api/api.js';
import { createApplication, deleteApplication } from '#src/api/application.js';
import { getSignInExperience, updateSignInExperience } from '#src/api/sign-in-experience.js';
import {
  createScopedM2mClient,
  expectForbiddenWithRequiredScopes,
  expectGuardInvalidInput,
  getManagementApiResourceAndScopes,
} from '#src/helpers/management-api-scopes.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';
import { devFeatureTest, generateEmail, generateTestName } from '#src/utils.js';

devFeatureTest.describe('Management API @capability code wipe-protection and inline guards', () => {
  const organizationApi = new OrganizationApiTest();

  /* eslint-disable @silverhand/fp/no-let -- initialized in beforeAll */
  let pool: DatabasePool;
  let resourceIndicator: string;
  let scopesByName: Map<string, Scope>;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    /* eslint-disable @silverhand/fp/no-mutation -- initialized in beforeAll */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    const resolved = await getManagementApiResourceAndScopes();
    resourceIndicator = resolved.resource.indicator;
    scopesByName = resolved.scopesByName;
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    await organizationApi.cleanUp();
    await pool.end();
  });

  it('protects @capability code fields on PATCH /sign-in-exp from wipes', async () => {
    const originalSie = await getSignInExperience();
    const [allClient, scopedClient] = await Promise.all([
      createScopedM2mClient([PredefinedScope.All], { resourceIndicator, scopesByName }),
      createScopedM2mClient(
        [ManagementApiScope.ReadSignInExperience, ManagementApiScope.UpdateSignInExperience],
        { resourceIndicator, scopesByName }
      ),
    ]);

    const initialCustomCss = '/* canary-sie-css */';
    const initialCustomContent = { en: '/* canary-custom-content */' };
    const initialCustomUiCsp = { scriptSrc: ['https://scripts.integration.test'] };
    const initialCustomUiAssets = { id: 'canary-ui-assets', createdAt: 1_700_000_000_000 };

    try {
      await runAsTenant(pool, defaultTenantId, async (tx) => {
        await tx.query(sql`
          update sign_in_experiences
          set custom_ui_assets = ${sql.jsonb(initialCustomUiAssets)},
              custom_ui_csp = ${sql.jsonb(initialCustomUiCsp)}
          where tenant_id = ${defaultTenantId} and id = 'default'
        `);
      });
      await updateSignInExperience({
        customCss: initialCustomCss,
        customContent: initialCustomContent,
      });

      const rejectedPayloads: ReadonlyArray<Record<string, unknown>> = [
        { customCss: 'body { color: red; }' },
        { customCss: '' },
        { customCss: null },
        { customContent: { en: 'replaced' } },
        { customContent: {} },
        { customUiCsp: { scriptSrc: ['https://evil.example.com'] } },
        { customUiCsp: {} },
        { customUiAssets: { id: 'other', createdAt: 1 } },
        { customUiAssets: null },
      ];

      for (const payload of rejectedPayloads) {
        // eslint-disable-next-line no-await-in-loop -- sequential wipe-protection checks on single row
        await expectForbiddenWithRequiredScopes(
          scopedClient.api.patch('sign-in-exp', { json: payload }),
          [PredefinedScope.All]
        );
      }

      // Stored values remain intact after every rejected attempt.
      const afterRejected = await scopedClient.api.get('sign-in-exp').json<SignInExperience>();
      expect(afterRejected.customCss).toBe(initialCustomCss);
      expect(afterRejected.customContent).toEqual(initialCustomContent);
      expect(afterRejected.customUiCsp).toEqual(initialCustomUiCsp);
      expect(afterRejected.customUiAssets).toEqual(initialCustomUiAssets);

      // Omitting all `@capability code` keys succeeds and preserves stored values.
      const updated = await scopedClient.api
        .patch('sign-in-exp', { json: { termsOfUseUrl: 'https://logto.dev/terms' } })
        .json<SignInExperience>();
      expect(updated.termsOfUseUrl).toBe('https://logto.dev/terms');
      expect(updated.customCss).toBe(initialCustomCss);
      expect(updated.customContent).toEqual(initialCustomContent);
      expect(updated.customUiCsp).toEqual(initialCustomUiCsp);
      expect(updated.customUiAssets).toEqual(initialCustomUiAssets);

      // Non-HTTP(S) URL schemes are rejected for scoped requests.
      const unsafeSchemeUrl = `${'javascript'}:alert(1)`;
      await expectGuardInvalidInput(
        scopedClient.api.patch('sign-in-exp', {
          json: { termsOfUseUrl: unsafeSchemeUrl },
        })
      );

      // Inline `all` guard for `removeUnusedDemoSocialConnector` and `all`-only custom-ui-assets route.
      await expectForbiddenWithRequiredScopes(
        scopedClient.api.patch('sign-in-exp', {
          searchParams: { removeUnusedDemoSocialConnector: 'true' },
          json: { termsOfUseUrl: 'https://logto.dev/terms' },
        }),
        [PredefinedScope.All]
      );
      await expectForbiddenWithRequiredScopes(
        scopedClient.api.post('sign-in-exp/default/custom-ui-assets'),
        [PredefinedScope.All]
      );

      // Legacy `all` token can still update and clear `@capability code` fields.
      const clearedByAll = await allClient.api
        .patch('sign-in-exp', {
          json: {
            customCss: null,
            customContent: {},
            customUiCsp: {},
            customUiAssets: null,
          },
        })
        .json<SignInExperience>();
      expect(clearedByAll.customCss).toBeNull();
      expect(clearedByAll.customContent).toEqual({});
      expect(clearedByAll.customUiCsp).toEqual({});
      expect(clearedByAll.customUiAssets).toBeNull();
    } finally {
      await Promise.allSettled([
        updateSignInExperience({
          customCss: originalSie.customCss,
          customContent: originalSie.customContent,
          customUiCsp: originalSie.customUiCsp,
          customUiAssets: originalSie.customUiAssets,
          termsOfUseUrl: originalSie.termsOfUseUrl,
        }),
        allClient.cleanUp(),
        scopedClient.cleanUp(),
      ]);
    }
  });

  it('protects customCss on account center, organizations, and app SIE', async () => {
    const originalAccountCenter = await getAccountCenter();
    const [allClient, scopedClient, testApp] = await Promise.all([
      createScopedM2mClient([PredefinedScope.All], { resourceIndicator, scopesByName }),
      createScopedM2mClient(
        [
          ManagementApiScope.ReadSignInExperience,
          ManagementApiScope.UpdateSignInExperience,
          ManagementApiScope.ReadOrganizations,
          ManagementApiScope.CreateOrganizations,
          ManagementApiScope.UpdateOrganizations,
          ManagementApiScope.ReadApplications,
        ],
        { resourceIndicator, scopesByName }
      ),
      createApplication(generateTestName(), ApplicationType.Traditional),
    ]);

    const initialAccountCss = '/* canary-account-center-css */';
    const initialOrgCss = '/* canary-org-css */';

    /* eslint-disable @silverhand/fp/no-let -- tracked for cleanup in finally */
    let createdOrgId: string | undefined;
    /* eslint-enable @silverhand/fp/no-let */

    try {
      // 1. Account center (`PATCH /account-center`)
      await updateAccountCenter({ customCss: initialAccountCss });

      for (const customCss of ['body { color: blue; }', '', null]) {
        // eslint-disable-next-line no-await-in-loop -- sequential assertions on single account center row
        await expectForbiddenWithRequiredScopes(
          scopedClient.api.patch('account-center', { json: { customCss } }),
          [PredefinedScope.All]
        );
      }

      const patchedAccountCenter = await scopedClient.api
        .patch('account-center', { json: { enabled: !originalAccountCenter.enabled } })
        .json<AccountCenter>();
      expect(patchedAccountCenter.customCss).toBe(initialAccountCss);

      const clearedAccountCenter = await allClient.api
        .patch('account-center', { json: { customCss: null } })
        .json<AccountCenter>();
      expect(clearedAccountCenter.customCss).toBeNull();

      // 2. Organizations (`POST /organizations` & `PATCH /organizations/:id`)
      for (const customCss of ['body { color: green; }', '', null]) {
        // eslint-disable-next-line no-await-in-loop -- sequential wipe-protection checks
        await expectForbiddenWithRequiredScopes(
          scopedClient.api.post('organizations', {
            json: { name: generateTestName(), customCss },
          }),
          [PredefinedScope.All]
        );
      }

      const createdOrg = await scopedClient.api
        .post('organizations', { json: { name: generateTestName() } })
        .json<Organization>();
      // eslint-disable-next-line @silverhand/fp/no-mutation -- record ID for finally cleanup
      createdOrgId = createdOrg.id;

      await allClient.api.patch(`organizations/${createdOrg.id}`, {
        json: { customCss: initialOrgCss },
      });

      for (const customCss of ['body { color: orange; }', '', null]) {
        // eslint-disable-next-line no-await-in-loop -- sequential wipe-protection checks
        await expectForbiddenWithRequiredScopes(
          scopedClient.api.patch(`organizations/${createdOrg.id}`, { json: { customCss } }),
          [PredefinedScope.All]
        );
      }

      const updatedName = generateTestName();
      const updatedOrg = await scopedClient.api
        .patch(`organizations/${createdOrg.id}`, { json: { name: updatedName } })
        .json<Organization>();
      expect(updatedOrg.name).toBe(updatedName);
      expect(updatedOrg.customCss).toBe(initialOrgCss);

      const clearedOrg = await allClient.api
        .patch(`organizations/${createdOrg.id}`, { json: { customCss: null } })
        .json<Organization>();
      expect(clearedOrg.customCss).toBeNull();

      // 3. Application sign-in experience (`PUT /applications/:applicationId/sign-in-experience`)
      await expectForbiddenWithRequiredScopes(
        scopedClient.api.put(`applications/${testApp.id}/sign-in-experience`, {
          json: { customCss: '/* blocked */' },
        }),
        [PredefinedScope.All]
      );
    } finally {
      await Promise.allSettled([
        updateAccountCenter({
          enabled: originalAccountCenter.enabled,
          customCss: originalAccountCenter.customCss,
        }),
        ...(createdOrgId ? [authedAdminApi.delete(`organizations/${createdOrgId}`)] : []),
        deleteApplication(testApp.id),
        allClient.cleanUp(),
        scopedClient.cleanUp(),
      ]);
    }
  });

  it('rejects jitOrganizationIds on scoped POST /one-time-tokens', async () => {
    const [ottClient, organization] = await Promise.all([
      createScopedM2mClient([ManagementApiScope.CreateOneTimeTokens], {
        resourceIndicator,
        scopesByName,
      }),
      organizationApi.create({ name: generateTestName() }),
    ]);

    /* eslint-disable @silverhand/fp/no-let -- tracked for cleanup in finally */
    let createdTokenId: string | undefined;
    /* eslint-enable @silverhand/fp/no-let */

    try {
      await expectForbiddenWithRequiredScopes(
        ottClient.api.post('one-time-tokens', {
          json: {
            email: generateEmail(),
            context: { jitOrganizationIds: [organization.id] },
          },
        }),
        [PredefinedScope.All]
      );

      const created = await ottClient.api
        .post('one-time-tokens', { json: { email: generateEmail() } })
        .json<{ id: string; token: string }>();
      // eslint-disable-next-line @silverhand/fp/no-mutation -- record ID for finally cleanup
      createdTokenId = created.id;
      expect(created.token.length).toBeGreaterThan(0);
    } finally {
      await Promise.allSettled([
        ...(createdTokenId ? [authedAdminApi.delete(`one-time-tokens/${createdTokenId}`)] : []),
        ottClient.cleanUp(),
      ]);
    }
  });
});
