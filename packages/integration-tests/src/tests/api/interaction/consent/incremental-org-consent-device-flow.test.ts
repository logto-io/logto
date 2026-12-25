import { UserScope } from '@logto/core-kit';
import { ApplicationType, GrantType, defaultTenantId } from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { deleteUser } from '#src/api/admin-user.js';
import { oidcApi } from '#src/api/api.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplication, deleteApplication } from '#src/api/application.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { assignUsersToRole, createRole, deleteRole } from '#src/api/role.js';
import { createScope } from '#src/api/scope.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUser } from '#src/helpers/user.js';
import { devFeatureTest, getAccessTokenPayload, randomString } from '#src/utils.js';

import {
  confirmDeviceCode,
  getCookieHeader,
  request,
  signInAndSubmitDeviceInteraction,
  type DeviceAuthorizationResponse,
} from './device-flow.helpers.js';
import { expectSameScopeSet, extractScopeNames } from './incremental-org-consent.helpers.js';

const deviceSuccessPath = '/device/success';

type ConsentPrompt = {
  reasons: string[];
  details: { missingResourceScopes?: Record<string, string[]> };
};

devFeatureTest.describe('incremental organization consent in Device Flow', () => {
  // eslint-disable-next-line @silverhand/fp/no-let -- pool handle assigned in beforeAll
  let pool: DatabasePool;

  /**
   * Native clients always get `native_client_prompt`, so a consent redirect alone proves nothing
   * in Device Flow; read why the provider asked from the pending interaction instead.
   */
  const findLatestConsentPrompt = async (applicationId: string) =>
    pool.one<ConsentPrompt>(sql`
      select payload->'prompt'->'reasons' as reasons, payload->'prompt'->'details' as details
      from oidc_model_instances
      where tenant_id = ${defaultTenantId}
        and model_name = 'Interaction'
        and payload->'params'->>'client_id' = ${applicationId}
      order by expires_at desc
      limit 1
    `);

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- pool handle assigned in beforeAll
    pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('asks for unconsented scopes without live roles, per organization, and resumes without looping', async () => {
    const organizationApi = new OrganizationApiTest();
    const { userProfile, user } = await generateNewUser({ username: true, password: true });
    const resource = await createResource();
    const application = await createApplication(
      `incremental-org-device-${randomString()}`,
      ApplicationType.Native,
      { isThirdParty: true, customClientMetadata: { isDeviceFlow: true } }
    );
    const [readScope, writeScope, userScope] = await Promise.all([
      createScope(resource.id, `api:read:${randomString()}`),
      createScope(resource.id, `api:write:${randomString()}`),
      createScope(resource.id, `api:list:${randomString()}`),
    ]);
    const globalRole = await createRole({ scopeIds: [readScope.id, userScope.id] });

    try {
      await assignUserConsentScopes(application.id, {
        userScopes: [UserScope.Organizations],
        resourceScopes: [userScope.id],
        organizationResourceScopes: [readScope.id, writeScope.id],
      });

      const [orgA, orgB, readRole] = await Promise.all([
        organizationApi.create({ name: `device-a:${randomString()}` }),
        organizationApi.create({ name: `device-b:${randomString()}` }),
        organizationApi.roleApi.create({
          name: `read:${randomString()}`,
          resourceScopeIds: [readScope.id],
        }),
      ]);
      await Promise.all([
        organizationApi.addUsers(orgA.id, [user.id]),
        organizationApi.addUsers(orgB.id, [user.id]),
      ]);
      // The user never holds the write scope through any role.
      await organizationApi.addUserRoles(orgA.id, user.id, [readRole.id]);

      const authorizeDevice = async (scopes: string[], organizationId?: string) =>
        oidcApi
          .post('device/auth', {
            body: new URLSearchParams({
              client_id: application.id,
              scope: ['openid', UserScope.Organizations, ...scopes].join(' '),
              resource: resource.indicator,
              ...(organizationId ? { organization_id: organizationId } : {}),
            }),
          })
          .json<DeviceAuthorizationResponse>();

      const submitConsent = async (cookieJar: string[], organizationId: string) => {
        const { redirectTo } = await consent(getCookieHeader(cookieJar), {
          organizationConsent: true,
          organizationIds: [organizationId],
        });
        const { response, cookieJar: nextCookieJar } = await request(redirectTo, {}, cookieJar);

        expect(response.status).toBe(302);
        expect(response.headers.get('location')).toBe(deviceSuccessPath);
        return nextCookieJar;
      };

      const expectConsentRedirect = (response: Response) => {
        expect(response.status).toBe(303);
        expect(response.headers.get('location')).toBe(`/consent?app_id=${application.id}`);
      };

      // Approve list for the user and read for Org A.
      const { cookieJar: signInCookieJar } = await confirmDeviceCode(
        await authorizeDevice([userScope.name, readScope.name])
      );
      const { response: firstConsentResponse, cookieJar: firstConsentCookieJar } =
        await signInAndSubmitDeviceInteraction(
          signInCookieJar,
          userProfile.username,
          userProfile.password
        );
      expectConsentRedirect(firstConsentResponse);
      const sessionCookieJar = await submitConsent(firstConsentCookieJar, orgA.id);

      // The new write scope requires consent even though no role grants it.
      const { response: writeResponse, cookieJar: writeCookieJar } = await confirmDeviceCode(
        await authorizeDevice([readScope.name, writeScope.name]),
        sessionCookieJar
      );
      expectConsentRedirect(writeResponse);
      const writePrompt = await findLatestConsentPrompt(application.id);
      expect(writePrompt.reasons).toContain('rs_scopes_missing');
      expect(writePrompt.details.missingResourceScopes).toEqual({
        [resource.indicator]: [writeScope.name],
      });
      const writeInfo = await getConsentInfo(getCookieHeader(writeCookieJar));
      const writeOrgA = writeInfo.organizations?.find(({ id }) => id === orgA.id);
      expect(extractScopeNames(writeOrgA?.missingResourceScopes, resource.indicator)).toEqual([
        writeScope.name,
      ]);
      expect(extractScopeNames(writeOrgA?.consentedResourceScopes, resource.indicator)).toEqual([
        readScope.name,
      ]);
      const afterWriteCookieJar = await submitConsent(writeCookieJar, orgA.id);

      // The Grant now holds every requested scope, so only the per-organization check can ask
      // for the unconnected Org B.
      const { response: orgBResponse, cookieJar: orgBCookieJar } = await confirmDeviceCode(
        await authorizeDevice([readScope.name, writeScope.name], orgB.id),
        afterWriteCookieJar
      );
      expectConsentRedirect(orgBResponse);
      const orgBPrompt = await findLatestConsentPrompt(application.id);
      expect(orgBPrompt.reasons).toContain('organization_consent_required');
      expect(orgBPrompt.reasons).not.toContain('rs_scopes_missing');
      const orgBInfo = await getConsentInfo(getCookieHeader(orgBCookieJar));
      expect(orgBInfo.organizationId).toBe(orgB.id);
      const [boundOrgB] = orgBInfo.organizations ?? [];
      assert(boundOrgB, new Error('Expected the bound organization'));
      expect(boundOrgB.isOrganizationConsented).toBe(false);
      expectSameScopeSet(extractScopeNames(boundOrgB.missingResourceScopes, resource.indicator), [
        readScope.name,
        writeScope.name,
      ]);
      const afterOrgBCookieJar = await submitConsent(orgBCookieJar, orgB.id);

      // A fully consented organization raises no consent reason of its own, and its resume
      // finishes without another round.
      const device = await authorizeDevice(
        [userScope.name, readScope.name, writeScope.name],
        orgA.id
      );
      const { response: coveredResponse, cookieJar: coveredCookieJar } = await confirmDeviceCode(
        device,
        afterOrgBCookieJar
      );
      expectConsentRedirect(coveredResponse);
      await expect(findLatestConsentPrompt(application.id)).resolves.toMatchObject({
        reasons: ['native_client_prompt'],
      });
      await submitConsent(coveredCookieJar, orgA.id);

      // The role and app now allow both list and read, but the user only approved list for themselves.
      await assignUsersToRole([user.id], globalRole.id);
      await assignUserConsentScopes(application.id, { resourceScopes: [readScope.id] });
      const { access_token: token } = await oidcApi
        .post('token', {
          body: new URLSearchParams({
            grant_type: GrantType.DeviceCode,
            client_id: application.id,
            device_code: device.device_code,
            resource: resource.indicator,
          }),
        })
        .json<{ access_token: string }>();
      const payload = getAccessTokenPayload(token);
      expect(payload).toMatchObject({ aud: resource.indicator, scope: userScope.name });
      expect(payload).not.toHaveProperty('organization_id');
    } finally {
      await Promise.all([
        deleteRole(globalRole.id),
        deleteApplication(application.id),
        deleteResource(resource.id),
        organizationApi.cleanUp(),
        deleteUser(user.id),
      ]);
    }
  });
});
