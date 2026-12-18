import { UserScope } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import { ApplicationType, defaultGrantTtlInDays, defaultTenantId, inSeconds } from '@logto/schemas';
import { assert, assertEnv, type Nullable } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import {
  createApplication,
  deleteApplication,
  getApplication,
  updateApplication,
} from '#src/api/application.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { type ExperienceClient } from '#src/client/experience/index.js';
import { demoAppRedirectUri } from '#src/constants.js';
import {
  authorizeWithSession,
  expectRedirectedError,
} from '#src/helpers/experience/authorization.js';
import { initClientAndSignInForDefaultTenant } from '#src/helpers/profile.js';
import {
  assertRefreshTokenInvalidGrant,
  createAppAndSignInWithPassword,
  refreshTokens,
} from '#src/helpers/session.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';
import { devFeatureDisabledTest, devFeatureTest, generateTestName } from '#src/utils.js';

import { createIncrementalOrgConsentFixture } from '../interaction/consent/incremental-org-consent.helpers.js';

const metadata = { grantTtlInDays: 7, rotateRefreshToken: true };

const userApi = new UserApiTest();
const credentials = generateNewUserProfile({ username: true, password: true });

// eslint-disable-next-line @silverhand/fp/no-let -- Pool initialized in beforeAll.
let pool: DatabasePool;

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
  await userApi.create(credentials);
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Pool initialized in beforeAll.
  pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
});

afterAll(async () => {
  await Promise.all([pool.end(), userApi.cleanUp()]);
});

// Follow the actual token issued by this authorization, even when the user has several grants.
const findGrant = async (refreshToken: Nullable<string>) => {
  assert(refreshToken, new Error('Expected a refresh token'));
  return pool.one<{ id: string; iat: number; exp: number }>(sql`
    select g.id, (g.payload->>'iat')::int as iat, (g.payload->>'exp')::int as exp
    from oidc_model_instances as rt
    join oidc_model_instances as g
      on g.tenant_id = rt.tenant_id and g.model_name = 'Grant' and g.id = rt.payload_grant_id
    where rt.tenant_id = ${defaultTenantId} and rt.model_name = 'RefreshToken' and rt.id = ${refreshToken}
      and rt.consumed_at is null and rt.expires_at > now()
      and (rt.payload->>'exp')::bigint > extract(epoch from now())
  `);
};

const expectGrantTtl = async (refreshToken: Nullable<string>, days: number) => {
  const grant = await findGrant(refreshToken);
  expect(grant.exp - grant.iat).toBe(days * inSeconds.oneDay);
  return grant;
};

const expireGrant = async (id: string) =>
  runAsTenant(pool, defaultTenantId, async (transaction) =>
    transaction.one(sql`
      update oidc_model_instances
      set payload = jsonb_set(payload, '{exp}', to_jsonb(extract(epoch from now())::bigint - 3600)),
          expires_at = now() - interval '1 hour'
      where tenant_id = ${defaultTenantId} and model_name = 'Grant' and id = ${id}
      returning id
    `)
  );

const expectSilentAuthorization = async (
  client: ExperienceClient,
  expected: 'code' | 'consent_required'
) => {
  const { status, location } = await authorizeWithSession(client, { prompt: Prompt.None });
  expect(status).toBe(303);
  if (expected === 'code') {
    expect(new URL(location).searchParams.get('code')).toBeTruthy();
  } else {
    expectRedirectedError(location, expected);
  }
};

devFeatureTest.describe('per-application grant TTL', () => {
  it('keeps a live grant on prompt=consent and applies updates and resets only to new grants', async () => {
    const { app, client, signIn, refreshToken } = await createAppAndSignInWithPassword({
      ...credentials,
      isThirdParty: true,
      scopes: [UserScope.Profile],
      customClientMetadata: metadata,
    });

    try {
      const original = await expectGrantTtl(refreshToken, 7);
      await updateApplication(app.id, {
        customClientMetadata: { ...app.customClientMetadata, grantTtlInDays: 2 },
      });
      await expect(findGrant(refreshToken)).resolves.toEqual(original);

      const prompt = await authorizeWithSession(client, { prompt: Prompt.Consent });
      expect(prompt).toMatchObject({ status: 303, location: `/consent?app_id=${app.id}` });
      const { redirectTo } = await client.send(consent);
      await client.resumeAuthorization(redirectTo);
      const nextToken = await client.getRefreshToken();
      expect(nextToken).not.toBe(refreshToken);
      await expect(findGrant(nextToken)).resolves.toEqual(original);

      const freshSession = await signIn();
      const fresh = await expectGrantTtl(freshSession.refreshToken, 2);
      expect(fresh.id).not.toBe(original.id);

      await updateApplication(app.id, { customClientMetadata: { alwaysIssueRefreshToken: true } });
      const resetSession = await signIn();
      const reset = await expectGrantTtl(resetSession.refreshToken, defaultGrantTtlInDays);
      expect(reset.id).not.toBe(fresh.id);
    } finally {
      await deleteApplication(app.id);
    }
  });

  it('rejects a still-live rotated refresh token and silent first-party authorization after grant expiry', async () => {
    const { app, client, refreshToken } = await createAppAndSignInWithPassword({
      ...credentials,
      customClientMetadata: metadata,
    });

    try {
      const original = await expectGrantTtl(refreshToken, 7);
      await expectSilentAuthorization(client, 'code');
      assert(refreshToken, new Error('Expected a refresh token'));
      const rotated = await refreshTokens({ clientId: app.id, refreshToken });
      assert(rotated.refreshToken, new Error('Expected refresh token rotation'));
      expect(rotated.refreshToken).not.toBe(refreshToken);
      expect(rotated.accessToken).toBeTruthy();

      await expireGrant(original.id);
      // The endpoint masks "grant is expired" as invalid_grant. Check that only the grant expired.
      const expired = await findGrant(rotated.refreshToken);
      expect(expired.id).toBe(original.id);
      expect(expired.exp).toBeLessThan(Date.now() / 1000);
      await assertRefreshTokenInvalidGrant({
        clientId: app.id,
        refreshToken: rotated.refreshToken,
      });
      await expectSilentAuthorization(client, 'consent_required');
    } finally {
      await deleteApplication(app.id);
    }
  });

  it('requests third-party consent again after expiry without forcing a consent prompt', async () => {
    const { app, client, refreshToken } = await createAppAndSignInWithPassword({
      ...credentials,
      isThirdParty: true,
      scopes: [UserScope.Profile],
      customClientMetadata: metadata,
    });

    try {
      const grant = await expectGrantTtl(refreshToken, 7);
      await expectSilentAuthorization(client, 'code');
      await expireGrant(grant.id);
      await expectSilentAuthorization(client, 'consent_required');

      // Override the SDK default of prompt=consent so only the missing grant can trigger consent.
      const prompt = await authorizeWithSession(client, { prompt: [] });
      expect(prompt).toMatchObject({ status: 303, location: `/consent?app_id=${app.id}` });
      const info = await client.send(getConsentInfo);
      expect(info.missingOIDCScope).toContain(UserScope.Profile);
    } finally {
      await deleteApplication(app.id);
    }
  });

  it('applies the configured TTL when incremental organization consent creates the grant', async () => {
    const fixture = await createIncrementalOrgConsentFixture('grant-ttl');
    const { app, user, organizationApi, orgScopeRead } = fixture;

    try {
      await updateApplication(app.id, {
        customClientMetadata: { ...app.customClientMetadata, grantTtlInDays: 7 },
      });
      const organization = await organizationApi.create({ name: generateTestName() });
      await organizationApi.addUsers(organization.id, [user.id]);
      const client = await fixture.signInToConsent({
        resources: [],
        scopes: [UserScope.Organizations, orgScopeRead.name],
      });
      const { redirectTo } = await client.send(consent, {
        organizationConsent: true,
        organizationIds: [organization.id],
      });
      await client.resumeAuthorization(redirectTo);
      await expectGrantTtl(await client.getRefreshToken(), 7);
    } finally {
      await fixture.cleanUp();
    }
  });
});

devFeatureDisabledTest.it(
  'loads an app with a persisted grant TTL but issues default-length grants',
  async () => {
    const app = await createApplication(generateTestName(), ApplicationType.SPA, {
      oidcClientMetadata: { redirectUris: [demoAppRedirectUri], postLogoutRedirectUris: [] },
    });

    try {
      // Simulate disabling dev features after the application was configured.
      await runAsTenant(pool, defaultTenantId, async (transaction) =>
        transaction.one(sql`
          update applications
          set custom_client_metadata = custom_client_metadata || ${sql.jsonb({ grantTtlInDays: 7 })}
          where tenant_id = ${defaultTenantId} and id = ${app.id}
          returning id
        `)
      );
      const stored = await getApplication(app.id);
      expect(stored.customClientMetadata.grantTtlInDays).toBe(7);
      const client = await initClientAndSignInForDefaultTenant(
        credentials.username,
        credentials.password,
        {
          appId: app.id,
        }
      );
      await expectGrantTtl(await client.getRefreshToken(), defaultGrantTtlInDays);

      const saved = await updateApplication(app.id, {
        customClientMetadata: { refreshTokenTtlInDays: 30 },
      });
      expect(saved.customClientMetadata.refreshTokenTtlInDays).toBe(30);
      expect(saved.customClientMetadata.grantTtlInDays).toBeUndefined();
    } finally {
      await deleteApplication(app.id);
    }
  }
);
