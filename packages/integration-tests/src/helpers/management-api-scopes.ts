import assert from 'node:assert';

import {
  ApplicationType,
  isManagementApi,
  ManagementApiScope,
  RoleType,
  type Application,
  type Resource,
  type Role,
  type Scope,
} from '@logto/schemas';
import { appendPath } from '@silverhand/essentials';
import ky, { HTTPError, type KyInstance } from 'ky';
import { z } from 'zod';

import { oidcApi } from '#src/api/api.js';
import {
  assignRolesToApplication,
  createApplicationWithSecret,
  deleteApplication,
} from '#src/api/application.js';
import { getResources } from '#src/api/resource.js';
import { createRole, deleteRole } from '#src/api/role.js';
import { getScopes } from '#src/api/scope.js';
import { logtoUrl } from '#src/constants.js';
import { generateTestName, getAccessTokenPayload } from '#src/utils.js';

export type RawTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
};

export type ScopedM2mClient = {
  application: Application;
  role: Role;
  accessToken: string;
  api: KyInstance;
  cleanUp: () => Promise<void>;
};

export const allReadOnlyManagementApiScopes = Object.values(ManagementApiScope).filter((scope) =>
  scope.startsWith('read:')
);

export const getManagementApiResourceAndScopes = async (): Promise<{
  resource: Resource;
  scopes: Scope[];
  scopesByName: Map<string, Scope>;
}> => {
  const resources = await getResources();
  const resource = resources.find(({ indicator }) => isManagementApi(indicator));
  assert(resource, 'Expected tenant Management API resource');

  const scopes = await getScopes(resource.id, {
    searchParams: { page_size: '100' },
  });

  return {
    resource,
    scopes,
    scopesByName: new Map(scopes.map((scope) => [scope.name, scope])),
  };
};

export const requestRawManagementApiToken = async (
  application: Pick<Application, 'id' | 'secret'>,
  resourceIndicator: string,
  scope?: string
): Promise<RawTokenResponse> => {
  const params = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: application.id,
    client_secret: application.secret,
    resource: resourceIndicator,
  });

  if (scope !== undefined) {
    params.set('scope', scope);
  }

  return oidcApi.post('token', { body: params }).json<RawTokenResponse>();
};

export const createBearerApi = (accessToken: string, headers?: Record<string, string>) =>
  ky.extend({
    prefixUrl: appendPath(new URL(logtoUrl), 'api'),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...headers,
    },
  });

export const createScopedM2mClient = async (
  scopeNames: readonly string[],
  options?: {
    resourceIndicator?: string;
    scopesByName?: ReadonlyMap<string, Scope>;
  }
): Promise<ScopedM2mClient> => {
  const resolved =
    options?.resourceIndicator && options.scopesByName
      ? { resourceIndicator: options.resourceIndicator, scopesByName: options.scopesByName }
      : await getManagementApiResourceAndScopes().then(({ resource, scopesByName }) => ({
          resourceIndicator: resource.indicator,
          scopesByName,
        }));

  const scopeIds = scopeNames.map((name) => {
    const scope = resolved.scopesByName.get(name);
    assert(scope, `Expected Management API scope "${name}"`);
    return scope.id;
  });

  const application = await createApplicationWithSecret(
    generateTestName(),
    ApplicationType.MachineToMachine
  );
  const role = await createRole({
    name: generateTestName(),
    type: RoleType.MachineToMachine,
    scopeIds,
  });

  try {
    await assignRolesToApplication(application.id, [role.id]);

    const tokenResponse = await requestRawManagementApiToken(
      application,
      resolved.resourceIndicator,
      scopeNames.join(' ')
    );

    const grantedScopes = new Set((tokenResponse.scope ?? '').split(' ').filter(Boolean));
    expect(grantedScopes).toEqual(new Set(scopeNames));

    const payload = getAccessTokenPayload(tokenResponse.access_token);
    expect(payload.organization_id).toBeUndefined();
    expect(payload.client_id).toBe(application.id);
    expect(payload.sub).toBe(application.id);

    return {
      application,
      role,
      accessToken: tokenResponse.access_token,
      api: createBearerApi(tokenResponse.access_token),
      cleanUp: async () => {
        await Promise.all([deleteApplication(application.id), deleteRole(role.id)]);
      },
    };
  } catch (error) {
    await Promise.all([deleteApplication(application.id), deleteRole(role.id)]);
    throw error;
  }
};

const forbiddenErrorBodyGuard = z.object({
  code: z.literal('auth.forbidden'),
  data: z.object({
    requiredScopes: z.array(z.string()).nonempty(),
  }),
});

export const expectForbiddenWithRequiredScopes = async (
  promise: Promise<unknown>,
  expectedRequiredScopes: readonly string[]
) => {
  const error: unknown = await promise.catch((error_: unknown) => error_);
  assert(error instanceof HTTPError, `Expected HTTPError 403, got: ${String(error)}`);
  expect(error.response.status).toBe(403);

  const body = forbiddenErrorBodyGuard.parse(await error.response.json());
  expect(new Set(body.data.requiredScopes)).toEqual(new Set(expectedRequiredScopes));
};

export const expectGuardInvalidInput = async (promise: Promise<unknown>) => {
  const error: unknown = await promise.catch((error_: unknown) => error_);
  assert(error instanceof HTTPError, `Expected HTTPError 400, got: ${String(error)}`);
  expect(error.response.status).toBe(400);

  const body: unknown = await error.response.json();
  expect(body).toMatchObject({
    code: 'guard.invalid_input',
  });
};

export const assertNoCanaryLeak = (
  label: string,
  payload: unknown,
  canaries: ReadonlyMap<string, string>,
  exemptNames: ReadonlySet<string> = new Set()
) => {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const leaked = [...canaries.entries()]
    .filter(([name, value]) => !exemptNames.has(name) && serialized.includes(value))
    .map(([name]) => name);

  expect({ label, leaked }).toEqual({ label, leaked: [] });
};
