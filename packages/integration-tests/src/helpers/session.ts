import { ReservedScope, UserScope } from '@logto/core-kit';
import { fetchTokenByRefreshToken } from '@logto/js';
import {
  ApplicationType,
  defaultTenantId,
  SignInIdentifier,
  type ApplicationUserConsentUser,
  type CustomClientMetadata,
  type GetUserSessionsResponse,
} from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { type DatabasePool, sql } from '@silverhand/slonik';

import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplication, createApplicationWithSecret } from '#src/api/application.js';
import { consent } from '#src/api/interaction.js';
import { defaultConfig } from '#src/client/index.js';
import { demoAppRedirectUri } from '#src/constants.js';
import { initExperienceClient, processSession } from '#src/helpers/client.js';
import { generateTestName } from '#src/utils.js';

const defaultScopes = [ReservedScope.OfflineAccess];

const userScopeValues = new Set<string>(Object.values(UserScope));

const pickUserScopes = (scopes: string[]) =>
  scopes.filter((scope): scope is UserScope => userScopeValues.has(scope));

type CreateAppAndSignInOptions = {
  username: string;
  password: string;
  isThirdParty?: boolean;
  scopes?: string[];
  appType?: ApplicationType;
  customClientMetadata?: CustomClientMetadata;
  appName?: string;
  redirectUri?: string;
};

type UserSession = GetUserSessionsResponse['sessions'][number];

export const findSessionByAppId = <T extends UserSession>(sessions: T[], appId: string) =>
  sessions.find((session) => session.payload.authorizations?.[appId]);

export const findUserConsent = async (pool: DatabasePool, applicationId: string, userId: string) =>
  pool.maybeOne<Pick<ApplicationUserConsentUser, 'resourceScopes' | 'createdAt'>>(sql`
    select resource_scopes, created_at
    from application_user_consent_users
    where tenant_id = ${defaultTenantId} and application_id = ${applicationId} and user_id = ${userId}
  `);

const tokenEndpoint = `${defaultConfig.endpoint}/oidc/token`;

export const assertRefreshTokenInvalidGrant = async (options: {
  clientId: string;
  refreshToken: string;
}): Promise<void> => {
  await fetchTokenByRefreshToken(
    {
      clientId: options.clientId,
      tokenEndpoint,
      refreshToken: options.refreshToken,
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (...args: Parameters<typeof fetch>): Promise<any> => {
      const response = await fetch(...args);
      expect(response.status).toBe(400);
      const body: unknown = await response.json();
      expect(body).toMatchObject({
        error: 'invalid_grant',
        error_description: 'grant request is invalid',
      });

      return body;
    }
  );
};

/** Exchange a refresh token at the token endpoint and return the parsed token response. */
export const refreshTokens = async (options: { clientId: string; refreshToken: string }) =>
  fetchTokenByRefreshToken(
    {
      clientId: options.clientId,
      tokenEndpoint,
      refreshToken: options.refreshToken,
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    async (...args: Parameters<typeof fetch>): Promise<any> => {
      const response = await fetch(...args);
      assert(response.ok, new Error(`Refresh token exchange failed with ${response.status}`));

      const body: unknown = await response.json();
      return body;
    }
  );

export const assertRefreshTokenValid = async (options: {
  clientId: string;
  refreshToken: string;
}): Promise<void> => {
  await refreshTokens(options);
};

export const createAppAndSignInWithPassword = async ({
  username,
  password,
  isThirdParty = false,
  scopes = defaultScopes,
  appType = ApplicationType.SPA,
  customClientMetadata,
  appName = generateTestName(),
  redirectUri = demoAppRedirectUri,
}: CreateAppAndSignInOptions) => {
  const createApp =
    appType === ApplicationType.Traditional ? createApplicationWithSecret : createApplication;
  const app = await createApp(appName, appType, {
    isThirdParty,
    oidcClientMetadata: {
      redirectUris: [redirectUri],
      postLogoutRedirectUris: [],
    },
    customClientMetadata: {
      alwaysIssueRefreshToken: true,
      ...customClientMetadata,
    },
  });

  const mergedScopes = Array.from(new Set([...defaultScopes, ...scopes]));
  const userScopes = pickUserScopes(mergedScopes);

  if (isThirdParty && userScopes.length > 0) {
    await assignUserConsentScopes(app.id, {
      userScopes,
    });
  }

  const signIn = async () => {
    const appSecret = appType === ApplicationType.Traditional ? app.secret : undefined;
    const client = await initExperienceClient({
      config: {
        appId: app.id,
        ...(appSecret ? { appSecret } : {}),
        scopes: mergedScopes,
      },
      redirectUri,
    });

    const { verificationId } = await client.verifyPassword({
      identifier: {
        type: SignInIdentifier.Username,
        value: username,
      },
      password,
    });

    await client.identifyUser({ verificationId });

    const { redirectTo } = await client.submitInteraction();

    if (isThirdParty) {
      await client.processSession(redirectTo, false);
      const { redirectTo: consentRedirectTo } = await consent(client.interactionCookie);
      // The provider rotates the session cookie on resume. Keep it for subsequent authorizations.
      await client.resumeAuthorization(consentRedirectTo);
    } else {
      await processSession(client, redirectTo);
    }

    return {
      client,
      refreshToken: await client.getRefreshToken(),
    };
  };

  const initialSignIn = await signIn();

  return {
    app,
    signIn,
    ...initialSignIn,
  };
};
