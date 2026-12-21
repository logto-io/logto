/* eslint-disable max-lines -- End-to-end canary sweep seeds and verifies all credential-bearing Management API surfaces in one shared fixture. */
import assert from 'node:assert';

import {
  ApplicationType,
  CaptchaType,
  defaultTenantId,
  LogResult,
  LogtoActionKey,
  ManagementApiScope,
  MfaFactor,
  OneTimeTokenStatus,
  PredefinedScope,
  readOnlyAccessHeader,
  RoleType,
  SsoProviderName,
  type Application,
  type ApplicationSecret,
  type CaptchaConfig,
  type CaptchaProvider,
  type ConnectorResponse,
  type Hook,
  type JsonObject,
  type Log,
  type LogtoAction,
  type OneTimeToken,
  type PersonalAccessToken,
  type Role,
  type Scope,
  type SsoConnector,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import {
  mockSocialConnectorConfig,
  mockSocialConnectorId,
} from '#src/__mocks__/connectors-mock.js';
import {
  accessTokenJwtCustomizerPayload,
  clientCredentialsJwtCustomizerPayload,
} from '#src/__mocks__/jwt-customizer.js';
import { createPersonalAccessToken } from '#src/api/admin-user.js';
import { authedAdminApi } from '#src/api/api.js';
import {
  assignRolesToApplication,
  createApplication,
  createApplicationSecret,
  deleteApplication,
} from '#src/api/application.js';
import { deleteCaptchaProvider, updateCaptchaProvider } from '#src/api/captcha-provider.js';
import { deleteConnectorById, listConnectors, postConnector } from '#src/api/connector.js';
import {
  deleteAction,
  deleteJwtCustomizer,
  upsertAction,
  upsertJwtCustomizer,
} from '#src/api/logto-config.js';
import { createOneTimeToken, deleteOneTimeTokenById } from '#src/api/one-time-token.js';
import { createRole, deleteRole } from '#src/api/role.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { isDevFeaturesEnabled, logtoUrl } from '#src/constants.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  allReadOnlyManagementApiScopes,
  assertNoCanaryLeak,
  createBearerApi,
  createScopedM2mClient,
  expectForbiddenWithRequiredScopes,
  expectGuardInvalidInput,
  getManagementApiResourceAndScopes,
  type ScopedM2mClient,
} from '#src/helpers/management-api-scopes.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';
import { UserApiTest } from '#src/helpers/user.js';
import { generateEmail, generatePassword, generateTestName, generateUsername } from '#src/utils.js';

const canaryPrefix = `canary_mapi_${generateStandardId(6)}`;
const makeCanary = (label: string) => `${canaryPrefix}_${label}_${generateStandardId(8)}`;

const canaries = new Map<string, string>([
  ['applicationLegacySecret', makeCanary('app_legacy_secret')],
  ['applicationSecretValue', makeCanary('app_secret_value')],
  ['personalAccessTokenValue', makeCanary('pat_value')],
  ['oneTimeTokenValue', makeCanary('ott_value')],
  ['hookSigningKey', makeCanary('hook_signing_key')],
  ['hookHeaderAuth', makeCanary('hook_header_auth')],
  ['hookHeaderApiKey', makeCanary('hook_header_api_key')],
  ['connectorConfigSecret', makeCanary('connector_secret')],
  ['ssoConnectorClientSecret', makeCanary('sso_client_secret')],
  ['captchaTurnstileSecret', makeCanary('captcha_turnstile')],
  ['captchaRecaptchaSecret', makeCanary('captcha_recaptcha')],
  ['captchaCapSecret', makeCanary('captcha_cap')],
  ['captchaGeetestSecret', makeCanary('captcha_geetest')],
  ['captchaFriendlySecret', makeCanary('captcha_friendly')],
  ['actionEnvSecret', makeCanary('action_env_secret')],
  ['jwtAccessEnvSecret', makeCanary('jwt_access_env_secret')],
  ['jwtM2mEnvSecret', makeCanary('jwt_m2m_env_secret')],
  ['webAuthnPublicKey', makeCanary('webauthn_public_key')],
  ['webAuthnCredentialId', makeCanary('webauthn_credential_id')],
  ['logGenericPassword', makeCanary('log_generic_password')],
  ['logGenericSecret', makeCanary('log_generic_secret')],
  ['logGenericToken', makeCanary('log_generic_token')],
  ['logGenericAuth', makeCanary('log_generic_auth')],
  ['logGenericApiKey', makeCanary('log_generic_api_key')],
  ['logGenericEnvVar', makeCanary('log_generic_env_var')],
  ['logBackupCodeList', makeCanary('log_mfa_backup_code')],
  ['logSamlCallbackContext', makeCanary('log_saml_context')],
  ['logBackupCodeSubmit', makeCanary('log_backup_submit')],
  ['logIdpInitiatedSsoSession', makeCanary('log_idp_sso_session')],
]);

const getCanary = (key: string): string => {
  const value = canaries.get(key);
  assert(value, `Missing canary "${key}"`);
  return value;
};

type SeededState = {
  resourceIndicator: string;
  scopesByName: Map<string, Scope>;
  allClient: ScopedM2mClient;
  readOnlyClient: ScopedM2mClient;
  canaryApp: Application;
  canaryAppSecret: ApplicationSecret;
  canaryRole: Role;
  canaryUserId: string;
  canaryUserPasswordDigest: string;
  canaryPat: PersonalAccessToken;
  canaryOneTimeToken: OneTimeToken;
  canaryHook: Hook;
  canaryConnectorId: string;
  canarySsoConnector: SsoConnector;
  canaryOrgId: string;
  canaryLogIds: string[];
};

const captchaVariants: ReadonlyArray<{ canaryKey: string; config: CaptchaConfig }> = [
  {
    canaryKey: 'captchaTurnstileSecret',
    config: {
      type: CaptchaType.Turnstile,
      siteKey: 'turnstile-site-key',
      secretKey: getCanary('captchaTurnstileSecret'),
    },
  },
  {
    canaryKey: 'captchaRecaptchaSecret',
    config: {
      type: CaptchaType.RecaptchaEnterprise,
      siteKey: 'recaptcha-site-key',
      secretKey: getCanary('captchaRecaptchaSecret'),
      projectId: 'recaptcha-project',
    },
  },
  {
    canaryKey: 'captchaCapSecret',
    config: {
      type: CaptchaType.Cap,
      endpoint: 'https://cap.example.com',
      siteKey: 'cap-site-key',
      secretKey: getCanary('captchaCapSecret'),
    },
  },
  {
    canaryKey: 'captchaGeetestSecret',
    config: {
      type: CaptchaType.Geetest,
      siteKey: 'geetest-site-key',
      secretKey: getCanary('captchaGeetestSecret'),
    },
  },
  {
    canaryKey: 'captchaFriendlySecret',
    config: {
      type: CaptchaType.FriendlyCaptcha,
      siteKey: 'friendly-site-key',
      secretKey: getCanary('captchaFriendlySecret'),
    },
  },
];

describe('Management API dynamic credential canary leak suite', () => {
  const userApi = new UserApiTest();
  const organizationApi = new OrganizationApiTest();
  const ssoConnectorApi = new SsoConnectorApi();

  /* eslint-disable @silverhand/fp/no-let -- Jest lifecycle manages shared fixtures and DB pool */
  let pool: DatabasePool;
  let state: SeededState | undefined;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    /* eslint-disable @silverhand/fp/no-mutation -- Jest beforeAll initializes shared test state */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });

    const { resource, scopesByName } = await getManagementApiResourceAndScopes();
    const [allClient, readOnlyClient] = await Promise.all([
      createScopedM2mClient([PredefinedScope.All], {
        resourceIndicator: resource.indicator,
        scopesByName,
      }),
      createScopedM2mClient(allReadOnlyManagementApiScopes, {
        resourceIndicator: resource.indicator,
        scopesByName,
      }),
    ]);

    // 1. Seed application (`applications.secret`) + application_secrets (`application_secrets.value`)
    //    + associate with a role & organization to cover relation routes.
    const canaryApp = await createApplication(generateTestName(), ApplicationType.MachineToMachine);
    const canaryAppSecret = await createApplicationSecret({
      applicationId: canaryApp.id,
      name: `canary-secret-${generateStandardId(4)}`,
    });
    const canaryRole = await createRole({
      name: generateTestName(),
      type: RoleType.MachineToMachine,
    });
    const canaryOrg = await organizationApi.create({ name: generateTestName() });
    await Promise.all([
      assignRolesToApplication(canaryApp.id, [canaryRole.id]),
      organizationApi.applications.add(canaryOrg.id, [canaryApp.id]),
    ]);

    // 2. Seed user with password + WebAuthn MFA credential + PAT (`personal_access_tokens.value`).
    const canaryUser = await userApi.create({
      username: generateUsername(),
      password: generatePassword(),
    });
    const canaryPat = await createPersonalAccessToken({
      userId: canaryUser.id,
      name: `canary-pat-${generateStandardId(4)}`,
    });

    // 3. Seed one-time token (`one_time_tokens.token`).
    const canaryOneTimeToken = await createOneTimeToken({
      email: generateEmail(),
    });

    // 4. Seed webhook (`hooks.signing_key` + typed `config.headers`).
    const canaryHook = await authedAdminApi
      .post('hooks', {
        json: {
          name: generateTestName(),
          events: ['User.Created'],
          config: {
            url: 'https://example.com/canary-webhook',
            headers: {
              Authorization: `Bearer ${getCanary('hookHeaderAuth')}`,
              'X-Api-Key': getCanary('hookHeaderApiKey'),
            },
          },
        },
      })
      .json<Hook>();

    // 5. Seed social connector (`connectors.config`). Remove any existing mock-social connector
    //    first so posting `mockSocialConnectorId` does not conflict on target.
    const existingConnectors = await listConnectors();
    await Promise.all(
      existingConnectors
        .filter(({ connectorId }) => connectorId === mockSocialConnectorId)
        .map(async ({ id }) => deleteConnectorById(id))
    );
    const canaryConnector = await postConnector({
      connectorId: mockSocialConnectorId,
      config: {
        ...mockSocialConnectorConfig,
        clientSecret: getCanary('connectorConfigSecret'),
      },
    });

    // 6. Seed OIDC Enterprise SSO connector (`sso_connectors.config` + `providerConfig` spread
    //    `clientSecret` fetched live against `${logtoUrl}/oidc`) and attach to org JIT.
    const canarySsoConnector = await ssoConnectorApi.create({
      providerName: SsoProviderName.OIDC,
      connectorName: `canary-sso-${generateStandardId(4)}`,
      domains: [`canary-${generateStandardId(4)}.example.com`],
      config: {
        clientId: 'canary-sso-client-id',
        clientSecret: getCanary('ssoConnectorClientSecret'),
        issuer: `${logtoUrl}/oidc`,
      },
      syncProfile: true,
    });
    await organizationApi.jit.ssoConnectors.add(canaryOrg.id, [canarySsoConnector.id]);

    // 7. Seed Actions & JWT customizers (`environmentVariables`) and initial CAPTCHA provider.
    await Promise.all([
      upsertAction(LogtoActionKey.PreRegister, {
        script: 'export default async function () { return true; }',
        environmentVariables: {
          ACTION_SECRET: getCanary('actionEnvSecret'),
        },
      }),
      upsertJwtCustomizer('access-token', {
        ...accessTokenJwtCustomizerPayload,
        environmentVariables: {
          ACCESS_TOKEN_SECRET: getCanary('jwtAccessEnvSecret'),
        },
      }),
      upsertJwtCustomizer('client-credentials', {
        ...clientCredentialsJwtCustomizerPayload,
        environmentVariables: {
          M2M_TOKEN_SECRET: getCanary('jwtM2mEnvSecret'),
        },
      }),
      updateCaptchaProvider({ config: captchaVariants[0]!.config }),
    ]);

    // 8. Overwrite SQL credential columns with deterministic unique canaries, seed a WebAuthn MFA
    //    verification with canary credential material, and seed raw unsanitized audit log rows.
    const canaryLogRows: ReadonlyArray<{ id: string; key: string; payload: JsonObject }> = [
      {
        id: generateStandardId(),
        key: 'Interaction.SignIn.Submit',
        payload: {
          key: 'Interaction.SignIn.Submit',
          result: LogResult.Success,
          password: getCanary('logGenericPassword'),
          clientSecret: getCanary('logGenericSecret'),
          accessToken: getCanary('logGenericToken'),
          authorization: getCanary('logGenericAuth'),
          apiKey: getCanary('logGenericApiKey'),
          environmentVariables: { KEY: getCanary('logGenericEnvVar') },
          mfa: {
            type: MfaFactor.BackupCode,
            codes: [getCanary('logBackupCodeList')],
          },
        },
      },
      {
        id: generateStandardId(),
        key: 'SamlApplication.Callback',
        payload: {
          key: 'SamlApplication.Callback',
          result: LogResult.Success,
          context: getCanary('logSamlCallbackContext'),
          entityEndpoint: 'https://example.com/acs',
        },
      },
      {
        id: generateStandardId(),
        key: 'Interaction.SignIn.Verification.BackupCode.Submit',
        payload: {
          key: 'Interaction.SignIn.Verification.BackupCode.Submit',
          result: LogResult.Error,
          payload: { code: getCanary('logBackupCodeSubmit') },
        },
      },
      {
        id: generateStandardId(),
        key: 'Interaction.SignIn.Verification.IdpInitiatedSso.Create',
        payload: {
          key: 'Interaction.SignIn.Verification.IdpInitiatedSso.Create',
          result: LogResult.Success,
          connectorId: canarySsoConnector.id,
          ssoSessionId: getCanary('logIdpInitiatedSsoSession'),
        },
      },
    ];

    const webAuthnVerification = {
      id: generateStandardId(),
      createdAt: new Date().toISOString(),
      type: MfaFactor.WebAuthn,
      rpId: 'localhost',
      credentialId: getCanary('webAuthnCredentialId'),
      publicKey: getCanary('webAuthnPublicKey'),
      transports: [],
      counter: 0,
      agent: 'canary-agent',
      name: 'Canary Passkey',
    };

    const canaryUserPasswordDigest = await runAsTenant(pool, defaultTenantId, async (tx) => {
      await tx.query(sql`
        update applications
        set secret = ${getCanary('applicationLegacySecret')}
        where tenant_id = ${defaultTenantId} and id = ${canaryApp.id}
      `);
      await tx.query(sql`
        update application_secrets
        set value = ${getCanary('applicationSecretValue')}
        where tenant_id = ${defaultTenantId}
          and application_id = ${canaryApp.id}
          and name = ${canaryAppSecret.name}
      `);
      await tx.query(sql`
        update personal_access_tokens
        set value = ${getCanary('personalAccessTokenValue')}
        where tenant_id = ${defaultTenantId}
          and user_id = ${canaryUser.id}
          and name = ${canaryPat.name}
      `);
      await tx.query(sql`
        update one_time_tokens
        set token = ${getCanary('oneTimeTokenValue')}
        where tenant_id = ${defaultTenantId} and id = ${canaryOneTimeToken.id}
      `);
      await tx.query(sql`
        update hooks
        set signing_key = ${getCanary('hookSigningKey')}
        where tenant_id = ${defaultTenantId} and id = ${canaryHook.id}
      `);
      await tx.query(sql`
        update users
        set mfa_verifications = ${sql.jsonb([webAuthnVerification])}
        where tenant_id = ${defaultTenantId} and id = ${canaryUser.id}
      `);

      for (const row of canaryLogRows) {
        // eslint-disable-next-line no-await-in-loop -- sequential inserts inside single transaction
        await tx.query(sql`
          insert into logs (tenant_id, id, key, payload)
          values (${defaultTenantId}, ${row.id}, ${row.key}, ${sql.jsonb(row.payload)})
        `);
      }

      const { passwordEncrypted } = await tx.one<{ passwordEncrypted: string }>(sql`
        select password_encrypted
        from users
        where tenant_id = ${defaultTenantId} and id = ${canaryUser.id}
      `);
      return passwordEncrypted;
    });

    canaries.set('userPasswordDigest', canaryUserPasswordDigest);

    state = {
      resourceIndicator: resource.indicator,
      scopesByName,
      allClient,
      readOnlyClient,
      canaryApp,
      canaryAppSecret,
      canaryRole,
      canaryUserId: canaryUser.id,
      canaryUserPasswordDigest,
      canaryPat,
      canaryOneTimeToken,
      canaryHook,
      canaryConnectorId: canaryConnector.id,
      canarySsoConnector,
      canaryOrgId: canaryOrg.id,
      canaryLogIds: canaryLogRows.map(({ id }) => id),
    };
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    if (state) {
      await Promise.allSettled([
        state.allClient.cleanUp(),
        state.readOnlyClient.cleanUp(),
        deleteApplication(state.canaryApp.id),
        deleteRole(state.canaryRole.id),
        deleteOneTimeTokenById(state.canaryOneTimeToken.id),
        authedAdminApi.delete(`hooks/${state.canaryHook.id}`),
        deleteConnectorById(state.canaryConnectorId),
        deleteCaptchaProvider(),
        deleteAction(LogtoActionKey.PreRegister),
        deleteJwtCustomizer('access-token'),
        deleteJwtCustomizer('client-credentials'),
        organizationApi.cleanUp(),
        ssoConnectorApi.cleanUp(),
        userApi.cleanUp(),
      ]);

      await pool.query(sql`
        delete from logs
        where tenant_id = ${defaultTenantId}
          and id = any(${sql.array(state.canaryLogIds, 'varchar')})
      `);
    }

    await pool.end();
  });

  it('returns unmasked credentials to an `all` token as canary baseline', async () => {
    assert(state);
    const {
      allClient,
      canaryApp,
      canaryUserId,
      canaryOneTimeToken,
      canaryHook,
      canaryConnectorId,
      canarySsoConnector,
    } = state;

    const [
      app,
      appSecrets,
      pats,
      ott,
      hook,
      connector,
      ssoConnector,
      captcha,
      action,
      accessJwt,
      m2mJwt,
      userWithHash,
      mfaWithWebAuthn,
    ] = await Promise.all([
      allClient.api.get(`applications/${canaryApp.id}`).json<Application>(),
      allClient.api.get(`applications/${canaryApp.id}/secrets`).json<ApplicationSecret[]>(),
      allClient.api
        .get(`users/${canaryUserId}/personal-access-tokens`)
        .json<PersonalAccessToken[]>(),
      allClient.api.get(`one-time-tokens/${canaryOneTimeToken.id}`).json<OneTimeToken>(),
      allClient.api.get(`hooks/${canaryHook.id}`).json<Hook>(),
      allClient.api.get(`connectors/${canaryConnectorId}`).json<ConnectorResponse>(),
      allClient.api
        .get(`sso-connectors/${canarySsoConnector.id}`)
        .json<SsoConnector & { providerConfig?: Record<string, unknown> }>(),
      allClient.api.get('captcha-provider').json<CaptchaProvider>(),
      allClient.api.get(`configs/actions/${LogtoActionKey.PreRegister}`).json<LogtoAction>(),
      allClient.api.get('configs/jwt-customizer/access-token').json<Record<string, unknown>>(),
      allClient.api
        .get('configs/jwt-customizer/client-credentials')
        .json<Record<string, unknown>>(),
      allClient.api
        .get(`users/${canaryUserId}`, { searchParams: { includePasswordHash: 'true' } })
        .json<{ passwordDigest?: string }>(),
      allClient.api
        .get(`users/${canaryUserId}/mfa-verifications`, {
          searchParams: { includeWebAuthnCredentials: 'true' },
        })
        .json<Array<{ publicKey?: string; credentialId?: string }>>(),
    ]);

    expect(app.secret).toBe(getCanary('applicationLegacySecret'));
    expect(appSecrets.some(({ value }) => value === getCanary('applicationSecretValue'))).toBe(
      true
    );
    expect(pats.some(({ value }) => value === getCanary('personalAccessTokenValue'))).toBe(true);
    expect(ott.token).toBe(getCanary('oneTimeTokenValue'));
    expect(hook.signingKey).toBe(getCanary('hookSigningKey'));
    expect(hook.config.headers).toMatchObject({
      Authorization: `Bearer ${getCanary('hookHeaderAuth')}`,
      'X-Api-Key': getCanary('hookHeaderApiKey'),
    });
    expect(JSON.stringify(connector.config)).toContain(getCanary('connectorConfigSecret'));
    expect(JSON.stringify(ssoConnector.config)).toContain(getCanary('ssoConnectorClientSecret'));
    expect(JSON.stringify(ssoConnector.providerConfig)).toContain(
      getCanary('ssoConnectorClientSecret')
    );
    expect(captcha.config.secretKey).toBe(getCanary('captchaTurnstileSecret'));
    expect(action.environmentVariables).toEqual({
      ACTION_SECRET: getCanary('actionEnvSecret'),
    });
    expect(accessJwt.environmentVariables).toEqual({
      ACCESS_TOKEN_SECRET: getCanary('jwtAccessEnvSecret'),
    });
    expect(m2mJwt.environmentVariables).toEqual({
      M2M_TOKEN_SECRET: getCanary('jwtM2mEnvSecret'),
    });
    expect(userWithHash.passwordDigest).toBe(state.canaryUserPasswordDigest);
    expect(mfaWithWebAuthn[0]?.publicKey).toBe(getCanary('webAuthnPublicKey'));
    expect(mfaWithWebAuthn[0]?.credentialId).toBe(getCanary('webAuthnCredentialId'));
  });

  it('leaks zero canary secrets across scoped GET routes, switches, and logs', async () => {
    assert(state);
    const {
      readOnlyClient,
      canaryApp,
      canaryRole,
      canaryOrgId,
      canaryUserId,
      canaryOneTimeToken,
      canaryHook,
      canaryConnectorId,
      canarySsoConnector,
      canaryLogIds,
    } = state;

    const scopedGetRoutes: ReadonlyArray<{ path: string; searchParams?: Record<string, string> }> =
      [
        // Applications & relation routes
        { path: 'applications' },
        { path: `applications/${canaryApp.id}` },
        { path: `applications/${canaryApp.id}/secrets` },
        { path: `applications/${canaryApp.id}/roles` },
        { path: `applications/${canaryApp.id}/organizations` },
        { path: `applications/${canaryApp.id}/access-control` },
        // Provider token grants are guarded behind dev features separately.
        ...(isDevFeaturesEnabled
          ? [{ path: `applications/${canaryApp.id}/provider-token-grants` }]
          : []),
        { path: `roles/${canaryRole.id}/applications` },
        { path: `organizations/${canaryOrgId}/applications` },
        // Users, PATs & handler-suppressed query switches
        {
          path: 'users',
          searchParams: {
            includePasswordHash: 'true',
            'search.id': canaryUserId,
            'mode.id': 'exact',
          },
        },
        {
          path: `users/${canaryUserId}`,
          searchParams: { includePasswordHash: 'true', includeSsoIdentities: 'true' },
        },
        {
          path: `users/${canaryUserId}/mfa-verifications`,
          searchParams: { includeWebAuthnCredentials: 'true' },
        },
        { path: `users/${canaryUserId}/personal-access-tokens` },
        { path: `users/${canaryUserId}/custom-data` },
        { path: `users/${canaryUserId}/roles` },
        { path: `users/${canaryUserId}/organizations` },
        { path: `users/${canaryUserId}/has-password` },
        // Organizations & JIT SSO connectors relation route
        { path: 'organizations' },
        { path: `organizations/${canaryOrgId}` },
        { path: `organizations/${canaryOrgId}/users` },
        { path: `organizations/${canaryOrgId}/jit/email-domains` },
        { path: `organizations/${canaryOrgId}/jit/roles` },
        { path: `organizations/${canaryOrgId}/jit/sso-connectors` },
        { path: 'organization-invitations' },
        { path: 'organization-roles' },
        { path: 'organization-scopes' },
        // Roles & Resources
        { path: 'roles' },
        { path: `roles/${canaryRole.id}` },
        { path: `roles/${canaryRole.id}/users` },
        { path: `roles/${canaryRole.id}/scopes` },
        { path: 'resources', searchParams: { includeScopes: 'true' } },
        // Connectors & Enterprise SSO
        { path: 'connector-factories' },
        { path: 'connectors' },
        { path: `connectors/${canaryConnectorId}` },
        { path: 'sso-connector-providers' },
        { path: 'sso-connectors' },
        { path: `sso-connectors/${canarySsoConnector.id}` },
        // Hooks
        { path: 'hooks' },
        { path: `hooks/${canaryHook.id}` },
        { path: `hooks/${canaryHook.id}/recent-logs` },
        // One-time tokens
        { path: 'one-time-tokens' },
        { path: `one-time-tokens/${canaryOneTimeToken.id}` },
        // Tenant settings, CAPTCHA, Actions & JWT Customizers
        { path: 'captcha-provider' },
        { path: 'configs/actions' },
        { path: `configs/actions/${LogtoActionKey.PreRegister}` },
        { path: 'configs/jwt-customizer' },
        { path: 'configs/jwt-customizer/access-token' },
        { path: 'configs/jwt-customizer/client-credentials' },
        { path: 'configs/admin-console' },
        { path: 'configs/oidc/session' },
        { path: 'configs/oidc/private-keys' },
        { path: 'configs/oidc/cookie-keys' },
        { path: 'configs/cimd' },
        { path: 'configs/id-token' },
        { path: 'domains' },
        { path: 'email-templates' },
        { path: 'user-assets/service-status' },
        // Sign-in experience & Account center
        { path: 'sign-in-exp' },
        { path: 'account-center' },
        { path: 'custom-phrases' },
        { path: 'custom-profile-fields' },
        // Dashboard
        { path: 'dashboard/users/total' },
        { path: 'dashboard/users/new' },
        { path: 'dashboard/users/active' },
        // Audit logs
        { path: 'logs', searchParams: { page_size: '100' } },
        ...canaryLogIds.map((logId) => ({ path: `logs/${logId}` })),
      ];

    const responses = await Promise.all(
      scopedGetRoutes.map(async ({ path, searchParams }) => {
        const body = await readOnlyClient.api.get(path, { searchParams }).json();
        return { path, body };
      })
    );

    const byPath = new Map<string, unknown>(responses.map(({ path, body }) => [path, body]));

    for (const { path, body } of responses) {
      assertNoCanaryLeak(`GET /${path}`, body, canaries);
    }

    // Spot-check exact masked shapes for every classified surface.
    expect(byPath.get(`applications/${canaryApp.id}`)).toMatchObject({ secret: '******' });
    expect(byPath.get(`applications/${canaryApp.id}/secrets`)).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: '******' })])
    );
    expect(byPath.get(`roles/${canaryRole.id}/applications`)).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: canaryApp.id, secret: '******' })])
    );
    expect(byPath.get(`organizations/${canaryOrgId}/applications`)).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: canaryApp.id, secret: '******' })])
    );
    expect(byPath.get(`users/${canaryUserId}/personal-access-tokens`)).toEqual(
      expect.arrayContaining([expect.objectContaining({ value: '******' })])
    );
    expect(byPath.get(`one-time-tokens/${canaryOneTimeToken.id}`)).toMatchObject({
      token: '******',
    });
    expect(byPath.get(`hooks/${canaryHook.id}`)).toMatchObject({
      signingKey: '******',
      config: {
        headers: {
          Authorization: '******',
          'X-Api-Key': '******',
        },
      },
    });
    expect(byPath.get(`connectors/${canaryConnectorId}`)).toMatchObject({ config: {} });
    expect(byPath.get(`sso-connectors/${canarySsoConnector.id}`)).toMatchObject({
      config: {},
      providerConfig: {},
    });
    expect(byPath.get(`organizations/${canaryOrgId}/jit/sso-connectors`)).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: canarySsoConnector.id, config: {} })])
    );
    expect(byPath.get(`configs/actions/${LogtoActionKey.PreRegister}`)).toMatchObject({
      environmentVariables: { ACTION_SECRET: '******' },
    });
    expect(byPath.get('configs/jwt-customizer/access-token')).toMatchObject({
      environmentVariables: { ACCESS_TOKEN_SECRET: '******' },
    });
    expect(byPath.get('configs/jwt-customizer/client-credentials')).toMatchObject({
      environmentVariables: { M2M_TOKEN_SECRET: '******' },
    });

    // Handler-suppressed user query switches must not return password hashes or WebAuthn keys.
    const scopedUser = byPath.get(`users/${canaryUserId}`) as Record<string, unknown>;
    expect(scopedUser).not.toHaveProperty('passwordDigest');
    expect(scopedUser).not.toHaveProperty('passwordAlgorithm');
    const scopedMfa = byPath.get(`users/${canaryUserId}/mfa-verifications`) as Array<
      Record<string, unknown>
    >;
    expect(scopedMfa).toHaveLength(1);
    expect(scopedMfa[0]).not.toHaveProperty('publicKey');
    expect(scopedMfa[0]).not.toHaveProperty('credentialId');

    // Audit log rows must mask sensitive keys, MFA backup codes, and #10142 log-key fields.
    for (const logId of canaryLogIds) {
      const log = byPath.get(`logs/${logId}`) as Log;
      expect(log.id).toBe(logId);
      assertNoCanaryLeak(`GET /logs/${logId}`, log, canaries);
    }

    // Provider access token retrieval is guarded behind dev features separately.
    if (isDevFeaturesEnabled) {
      // Credential-retrieval GET route stays `all`-only even when holding every `read:*` scope.
      await expectForbiddenWithRequiredScopes(
        readOnlyClient.api.get(
          `users/${canaryUserId}/social-connectors/${canaryConnectorId}/access-token`
        ),
        [PredefinedScope.All]
      );
    }
  });

  it('masks CAPTCHA config.secretKey across all provider variants', async () => {
    assert(state);
    const { readOnlyClient } = state;

    for (const { canaryKey, config } of captchaVariants) {
      // eslint-disable-next-line no-await-in-loop -- single tenant CAPTCHA provider row per variant
      await updateCaptchaProvider({ config });
      // eslint-disable-next-line no-await-in-loop -- verify each union variant sequentially
      const response = await readOnlyClient.api.get('captcha-provider').json<CaptchaProvider>();

      expect(response.config).toMatchObject({
        type: config.type,
        secretKey: '******',
      });
      assertNoCanaryLeak(`GET /captcha-provider (${config.type})`, response, canaries);
      expect(JSON.stringify(response)).not.toContain(getCanary(canaryKey));
    }
  });

  it('enforces masking, opt-outs, and mask rejection on scoped write echoes', async () => {
    assert(state);
    const { resourceIndicator, scopesByName } = state;
    const writeClient = await createScopedM2mClient(
      [
        ManagementApiScope.ReadHooks,
        ManagementApiScope.CreateHooks,
        ManagementApiScope.UpdateHooks,
        ManagementApiScope.DeleteHooks,
        ManagementApiScope.ReadOneTimeTokens,
        ManagementApiScope.CreateOneTimeTokens,
        ManagementApiScope.UpdateOneTimeTokens,
        ManagementApiScope.DeleteOneTimeTokens,
      ],
      { resourceIndicator, scopesByName }
    );

    const createdHookHeaderCanary = makeCanary('created_hook_header');
    const patchedHookHeaderCanary = makeCanary('patched_hook_header');
    const localCanaries = new Map([
      ...canaries.entries(),
      ['createdHookHeader', createdHookHeaderCanary],
      ['patchedHookHeader', patchedHookHeaderCanary],
    ]);

    /* eslint-disable @silverhand/fp/no-let -- tracked for cleanup in finally */
    let createdHookId: string | undefined;
    let createdOttId: string | undefined;
    /* eslint-enable @silverhand/fp/no-let */

    try {
      // 1. POST /hooks: allowUnmaskedCredentials=['signingKey'] returns minted signingKey unmasked
      //    while config.headers stays masked.
      const createdHook = await writeClient.api
        .post('hooks', {
          json: {
            name: generateTestName(),
            events: ['User.Created'],
            config: {
              url: 'https://example.com/scoped-hook',
              headers: {
                Authorization: `Bearer ${createdHookHeaderCanary}`,
              },
            },
          },
        })
        .json<Hook>();
      // eslint-disable-next-line @silverhand/fp/no-mutation -- record ID for finally cleanup
      createdHookId = createdHook.id;

      expect(createdHook.signingKey.length).toBeGreaterThan(0);
      expect(createdHook.signingKey).not.toBe('******');
      expect(createdHook.config.headers).toEqual({ Authorization: '******' });
      assertNoCanaryLeak('POST /hooks', createdHook, localCanaries);

      const mintedSigningKey = createdHook.signingKey;
      localCanaries.set('mintedHookSigningKey', mintedSigningKey);

      // 2. PATCH /hooks/:id: echo response masks BOTH signingKey and config.headers.
      const patchedHook = await writeClient.api
        .patch(`hooks/${createdHook.id}`, {
          json: {
            name: generateTestName(),
            config: {
              url: 'https://example.com/scoped-hook-updated',
              headers: {
                Authorization: `Bearer ${patchedHookHeaderCanary}`,
              },
            },
          },
        })
        .json<Hook>();

      expect(patchedHook.signingKey).toBe('******');
      expect(patchedHook.config.headers).toEqual({ Authorization: '******' });
      assertNoCanaryLeak('PATCH /hooks/:id', patchedHook, localCanaries);

      // 3. PATCH /hooks/:id/signing-key: returns ONLY the newly rotated signingKey unmasked while
      //    keeping existing config.headers masked.
      const rotatedHook = await writeClient.api
        .patch(`hooks/${createdHook.id}/signing-key`)
        .json<Hook>();

      expect(rotatedHook.signingKey.length).toBeGreaterThan(0);
      expect(rotatedHook.signingKey).not.toBe('******');
      expect(rotatedHook.signingKey).not.toBe(mintedSigningKey);
      expect(rotatedHook.config.headers).toEqual({ Authorization: '******' });
      assertNoCanaryLeak('PATCH /hooks/:id/signing-key', rotatedHook, localCanaries);

      // 4. Submitting masked placeholder '******' on POST /hooks or PATCH /hooks/:id returns 400.
      await expectGuardInvalidInput(
        writeClient.api.post('hooks', {
          json: {
            name: generateTestName(),
            events: ['User.Created'],
            config: {
              url: 'https://example.com/masked-hook',
              headers: { Authorization: '******' },
            },
          },
        })
      );
      await expectGuardInvalidInput(
        writeClient.api.patch(`hooks/${createdHook.id}`, {
          json: {
            config: {
              url: 'https://example.com/scoped-hook-updated',
              headers: { Authorization: '******' },
            },
          },
        })
      );

      // 5. POST /one-time-tokens: allowUnmaskedCredentials=['token'] returns minted token unmasked.
      const email = generateEmail();
      const createdOtt = await writeClient.api
        .post('one-time-tokens', { json: { email } })
        .json<OneTimeToken>();
      // eslint-disable-next-line @silverhand/fp/no-mutation -- record ID for finally cleanup
      createdOttId = createdOtt.id;

      expect(createdOtt.token.length).toBeGreaterThan(0);
      expect(createdOtt.token).not.toBe('******');
      localCanaries.set('mintedOttToken', createdOtt.token);

      // 6. POST /one-time-tokens/verify: echo response masks token.
      const verifiedOtt = await writeClient.api
        .post('one-time-tokens/verify', {
          json: { email, token: createdOtt.token },
        })
        .json<OneTimeToken>();

      expect(verifiedOtt.token).toBe('******');
      assertNoCanaryLeak('POST /one-time-tokens/verify', verifiedOtt, localCanaries);

      // 7. PUT /one-time-tokens/:id/status: echo response masks token.
      const updatedOtt = await writeClient.api
        .put(`one-time-tokens/${createdOtt.id}/status`, {
          json: { status: OneTimeTokenStatus.Revoked },
        })
        .json<OneTimeToken>();

      expect(updatedOtt.token).toBe('******');
      assertNoCanaryLeak('PUT /one-time-tokens/:id/status', updatedOtt, localCanaries);
    } finally {
      await Promise.allSettled([
        ...(createdHookId ? [authedAdminApi.delete(`hooks/${createdHookId}`)] : []),
        ...(createdOttId ? [deleteOneTimeTokenById(createdOttId)] : []),
        writeClient.cleanUp(),
      ]);
    }
  });

  it('keeps masking and capability gating when spoofing read-only header', async () => {
    assert(state);
    const {
      readOnlyClient,
      canaryApp,
      canaryHook,
      canaryConnectorId,
      canarySsoConnector,
      canaryUserId,
      resourceIndicator,
      scopesByName,
    } = state;

    const spoofedReadApi = createBearerApi(readOnlyClient.accessToken, {
      [readOnlyAccessHeader]: 'true',
    });

    const [app, hook, connector, ssoConnector, captcha, jwtCustomizer, user] = await Promise.all([
      spoofedReadApi.get(`applications/${canaryApp.id}`).json<Application>(),
      spoofedReadApi.get(`hooks/${canaryHook.id}`).json<Hook>(),
      spoofedReadApi.get(`connectors/${canaryConnectorId}`).json<ConnectorResponse>(),
      spoofedReadApi
        .get(`sso-connectors/${canarySsoConnector.id}`)
        .json<SsoConnector & { providerConfig?: Record<string, unknown> }>(),
      spoofedReadApi.get('captcha-provider').json<CaptchaProvider>(),
      spoofedReadApi.get('configs/jwt-customizer/access-token').json<Record<string, unknown>>(),
      spoofedReadApi
        .get(`users/${canaryUserId}`, { searchParams: { includePasswordHash: 'true' } })
        .json<Record<string, unknown>>(),
    ]);

    for (const [label, payload] of [
      ['spoofed GET /applications/:id', app],
      ['spoofed GET /hooks/:id', hook],
      ['spoofed GET /connectors/:id', connector],
      ['spoofed GET /sso-connectors/:id', ssoConnector],
      ['spoofed GET /captcha-provider', captcha],
      ['spoofed GET /configs/jwt-customizer/access-token', jwtCustomizer],
      ['spoofed GET /users/:userId', user],
    ] as const) {
      assertNoCanaryLeak(label, payload, canaries);
    }

    // `GET /applications/:id` omits `secret` completely under `isReadOnly`, while `koaGuard`
    // credential masking still masks hooks, connectors, SSO connectors, CAPTCHA, and JWT customizers.
    expect(app).not.toHaveProperty('secret');
    expect(hook.signingKey).toBe('******');
    expect(hook.config.headers).toEqual({ Authorization: '******', 'X-Api-Key': '******' });
    expect(connector.config).toEqual({});
    expect(ssoConnector.config).toEqual({});
    expect(ssoConnector.providerConfig).toEqual({});
    expect(captcha.config.secretKey).toBe('******');
    expect(jwtCustomizer.environmentVariables).toEqual({ ACCESS_TOKEN_SECRET: '******' });
    expect(user).not.toHaveProperty('passwordDigest');

    // Credential-only GET routes guarded by `assertNotReadOnly` remain blocked when the header is set.
    await expectRejects(spoofedReadApi.get(`applications/${canaryApp.id}/secrets`), {
      code: 'auth.read_only_access',
      status: 403,
    });

    // Spoofing the header on a scoped write with a `@capability code` field still returns 403.
    const sieClient = await createScopedM2mClient([ManagementApiScope.UpdateSignInExperience], {
      resourceIndicator,
      scopesByName,
    });

    try {
      const spoofedSieApi = createBearerApi(sieClient.accessToken, {
        [readOnlyAccessHeader]: 'true',
      });
      await expectRejects(
        spoofedSieApi.patch('sign-in-exp', { json: { customCss: 'body { color: red; }' } }),
        {
          code: 'auth.read_only_access',
          status: 403,
        }
      );
    } finally {
      await sieClient.cleanUp();
    }
  });
});
/* eslint-enable max-lines */
