import assert from 'node:assert';

import { defaultManagementApi } from '@logto/schemas';

import { oidcApi } from '#src/api/api.js';
import { getScopes } from '#src/api/scope.js';

export const findManagementApiScope = async (name: string) => {
  const scopes = await getScopes(defaultManagementApi.resource.id, {
    searchParams: { 'search.name': name },
  });
  const scope = scopes.find((scope) => scope.name === name);
  assert(scope, 'expected the provisioned scope ' + name);
  return scope;
};

export const requestManagementApiToken = async (
  application: { id: string; secret: string },
  ...scopes: string[]
) => {
  const token = await oidcApi
    .post('token', {
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: application.id,
        client_secret: application.secret,
        resource: defaultManagementApi.resource.indicator,
        scope: scopes.join(' '),
      }),
    })
    .json<{ access_token: string; scope: string }>();
  expect(new Set(token.scope.split(' '))).toEqual(new Set(scopes));
  return token.access_token;
};
