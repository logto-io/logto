import { createHash, randomBytes } from 'node:crypto';

import { UserScope } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import { ApplicationType, GrantType, type MissingResourceScopes } from '@logto/schemas';
import { assert, conditional } from '@silverhand/essentials';
import ky from 'ky';

import { deleteUser } from '#src/api/admin-user.js';
import { oidcApi } from '#src/api/api.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { createScope } from '#src/api/scope.js';
import { ExperienceClient } from '#src/client/experience/index.js';
import { logtoUrl } from '#src/constants.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { createUserByAdmin } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import {
  generatePassword,
  generateResourceIndicator,
  generateResourceName,
  generateUsername,
  getAccessTokenPayload,
  randomString,
} from '#src/utils.js';

const redirectUri = 'http://example.com';
const codeVerifier = randomBytes(32).toString('base64url');
const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

type AuthorizeOptions = {
  scopes: string[];
  resources?: string[];
  organizationId?: string;
  prompt?: string;
};

/** Unlike the SDK, send `prompt` only when given, so any other consent comes from the policy. */
export const buildAuthorizationUrl = (
  appId: string,
  { scopes, resources = [], organizationId, prompt }: AuthorizeOptions
) => {
  const search = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: ['openid', ...scopes].join(' '),
    state: randomString(),
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    ...conditional(organizationId && { organization_id: organizationId }),
    ...conditional(prompt && { prompt }),
  });

  for (const resource of resources) {
    search.append('resource', resource);
  }

  return new URL(`/oidc/auth?${search.toString()}`, logtoUrl);
};

export const followRedirect = async (session: ExperienceClient, redirectTo: string) => {
  const response = await ky.get(redirectTo, {
    headers: { cookie: session.getCookieHeader(new URL(redirectTo).pathname) },
    redirect: 'manual',
    throwHttpErrors: false,
  });
  session.mergeRawCookies(response.headers.getSetCookie());

  return response;
};

export const authorize = async (
  session: ExperienceClient,
  appId: string,
  options: AuthorizeOptions
) => followRedirect(session, buildAuthorizationUrl(appId, options).href);

const getCallback = (response: Response) => {
  expect(response.status).toBe(303);
  const callback = new URL(response.headers.get('location') ?? '');
  const expected = new URL(redirectUri);
  expect(callback.origin).toBe(expected.origin);
  expect(callback.pathname).toBe(expected.pathname);

  return callback.searchParams;
};

export const expectConsentPage = (response: Response, appId: string) => {
  expect(response.status).toBe(303);
  expect(response.headers.get('location')).toBe(`/consent?app_id=${appId}`);
};

export const expectCode = (response: Response) => {
  const params = getCallback(response);
  expect(params.get('error')).toBeNull();
  const code = params.get('code');
  assert(code, new Error('Expected an authorization code'));
  return code;
};

/** Request the API token directly with the code from `authorize`, before any refresh. */
export const exchangeCodeForResource = async (
  app: { id: string; secret: string },
  code: string,
  resource: string
) => {
  const credentials = Buffer.from(`${app.id}:${app.secret}`).toString('base64');
  const { access_token: token } = await oidcApi
    .post('token', {
      headers: { authorization: `Basic ${credentials}` },
      body: new URLSearchParams({
        grant_type: GrantType.AuthorizationCode,
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
        resource,
      }),
    })
    .json<{ access_token: string }>();
  return getAccessTokenPayload(token);
};

export const expectError = (response: Response, error: string) => {
  expect(getCallback(response).get('error')).toBe(error);
};

export const extractScopeNames = (list: MissingResourceScopes[] | undefined, indicator: string) =>
  list?.find(({ resource }) => resource.indicator === indicator)?.scopes.map(({ name }) => name) ??
  [];

export const expectSameScopeSet = (
  actual: readonly string[] | undefined,
  expected: readonly string[]
) => {
  expect(actual?.slice().sort()).toEqual(expected.slice().sort());
};

export const startPromptConsent = async (
  sessionClient: ExperienceClient,
  config: {
    appId: string;
    appSecret: string;
    resources?: string[];
    scopes: string[];
    organizationId?: string;
  }
) => {
  const { appId, appSecret, resources, scopes, organizationId } = config;
  const nextClient = new ExperienceClient({
    appId,
    appSecret,
    resources,
    scopes,
    prompt: Prompt.Consent,
  });
  const authResponse = await nextClient.startAuthorization(
    redirectUri,
    organizationId ? { extraParams: { organization_id: organizationId } } : {},
    sessionClient.getCookieHeader('/oidc/auth')
  );

  expectConsentPage(authResponse, appId);
  nextClient.assignRawCookies([...sessionClient.rawCookies]);
  nextClient.mergeRawCookies(authResponse.headers.getSetCookie());
  return nextClient;
};

export const createIncrementalOrgConsentFixture = async (prefix: string) => {
  const username = generateUsername();
  const password = generatePassword();
  const organizationApi = new OrganizationApiTest();
  const [user, resource1, resource2, orgScopeRead, orgScopeWrite] = await Promise.all([
    createUserByAdmin({ username, password }),
    createResource(generateResourceName(), generateResourceIndicator()),
    createResource(generateResourceName(), generateResourceIndicator()),
    organizationApi.scopeApi.create({ name: `org:read:${randomString()}` }),
    organizationApi.scopeApi.create({ name: `org:write:${randomString()}` }),
  ]);
  const [scope1Read, scope1Write, scope2Read, app] = await Promise.all([
    createScope(resource1.id, `api1:read:${randomString()}`),
    createScope(resource1.id, `api1:write:${randomString()}`),
    createScope(resource2.id, `api2:read:${randomString()}`),
    createApplicationWithSecret(`${prefix}-${randomString()}`, ApplicationType.Traditional, {
      isThirdParty: true,
      oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
      customClientMetadata: { alwaysIssueRefreshToken: true },
    }),
  ]);

  await assignUserConsentScopes(app.id, {
    userScopes: [UserScope.Profile, UserScope.Organizations],
    organizationScopes: [orgScopeRead.id, orgScopeWrite.id],
    organizationResourceScopes: [scope1Read.id, scope1Write.id, scope2Read.id],
  });

  const signInToConsent = async (options: {
    resources: string[];
    scopes: string[];
    organizationId?: string;
  }) => {
    const client = await initExperienceClient({
      config: { appId: app.id, appSecret: app.secret, ...options },
      redirectUri,
      options: options.organizationId
        ? { extraParams: { organization_id: options.organizationId } }
        : undefined,
    });
    await identifyUserWithUsernamePassword(client, username, password);
    const { redirectTo } = await client.submitInteraction();
    await client.processSession(redirectTo, false);
    return client;
  };

  const cleanUp = async () =>
    Promise.all([
      deleteApplication(app.id),
      deleteResource(resource1.id),
      deleteResource(resource2.id),
      organizationApi.cleanUp(),
      deleteUser(user.id),
    ]);

  return {
    username,
    password,
    user,
    resource1,
    resource2,
    scope1Read,
    scope1Write,
    scope2Read,
    orgScopeRead,
    orgScopeWrite,
    app,
    organizationApi,
    signInToConsent,
    cleanUp,
  };
};
