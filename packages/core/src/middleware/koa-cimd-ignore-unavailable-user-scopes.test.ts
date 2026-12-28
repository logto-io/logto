import { UserScope } from '@logto/core-kit';
import { type CimdConfig } from '@logto/schemas';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';
import createMockContext from '#src/test-utils/jest-koa-mocks/create-mock-context.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { MockQueries } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import koaAuditLog from './koa-audit-log.js';
import koaCimdIgnoreUnavailableUserScopes from './koa-cimd-ignore-unavailable-user-scopes.js';

const { jest } = import.meta;

const cimdClientId = 'https://client.example.com/metadata.json';
const request = Object.freeze({
  client_id: cimdClientId,
  scope: 'openid offline_access profile phone read:data unknown address',
});

const getCimdConfig = jest.fn(
  async (): Promise<CimdConfig> => ({ enabled: true, ignoreUnavailableUserScopes: true })
);
const findAllUserScopes = jest.fn(async () => [UserScope.Profile, UserScope.Email]);
const queries = new MockQueries({
  logtoConfigs: { getCimdConfig },
  cimd: { userScopes: { insert: jest.fn(), findAll: findAllUserScopes, delete: jest.fn() } },
});

// eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- minimal env-set stub scoped to the fields the middleware reads
const buildEnvSet = (cimdEnabled = true) => ({ oidc: { cimdEnabled } }) as EnvSet;

const runMiddleware = async (
  params: Record<string, string>,
  { cimdEnabled = true, path = '/auth' } = {}
) => {
  const logContext = createMockLogContext();
  const ctx = createMockContext({
    url: `${path}?${new URLSearchParams(params).toString()}`,
    customProperties: logContext,
  });
  const receivedQuery = jest.fn();
  const next = jest.fn(async () => {
    receivedQuery(ctx.request.query);
  });

  await koaCimdIgnoreUnavailableUserScopes(buildEnvSet(cimdEnabled), queries)(ctx, next);

  expect(next).toHaveBeenCalledTimes(1);

  return { receivedQuery, prependLogs: logContext.prependAllLogEntries };
};

const expectUnchanged = async (...args: Parameters<typeof runMiddleware>) => {
  const { receivedQuery, prependLogs } = await runMiddleware(...args);

  expect(receivedQuery).toHaveBeenCalledWith(args[0]);
  expect(prependLogs).not.toHaveBeenCalled();
};

describe('koaCimdIgnoreUnavailableUserScopes()', () => {
  beforeEach(() => {
    Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isSsrfProtectionEnabled: true,
      ssrfAllowedAddresses: [],
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
    Sinon.restore();
  });

  it('removes only the user scopes the tenant has not enabled', async () => {
    const { receivedQuery } = await runMiddleware(request);

    expect(receivedQuery).toHaveBeenCalledWith({
      ...request,
      scope: 'openid offline_access profile read:data unknown',
    });
  });

  it('saves the ignored scopes with the log entries the provider creates', async () => {
    const insertLog = jest.fn();
    const ctx = {
      ...createContextWithRouteParameters({
        url: `/auth?${new URLSearchParams(request).toString()}`,
      }),
      ...createMockLogContext(),
    };

    await koaAuditLog(new MockQueries({ logs: { insertLog } }))(ctx, async () =>
      koaCimdIgnoreUnavailableUserScopes(buildEnvSet(), queries)(ctx, async () => {
        ctx.createLog('Interaction.Create');
      })
    );

    expect(insertLog).toHaveBeenCalledTimes(1);
    expect(insertLog).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'Interaction.Create',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- `expect.objectContaining()` returns any
        payload: expect.objectContaining({ ignoredUserScopes: ['phone', 'address'] }),
      })
    );
  });

  it.each<CimdConfig>([{ enabled: true }, { enabled: true, ignoreUnavailableUserScopes: false }])(
    'leaves the request unchanged while the setting is off: %j',
    async (config) => {
      getCimdConfig.mockResolvedValueOnce(config);

      await expectUnchanged(request);
      expect(findAllUserScopes).not.toHaveBeenCalled();
    }
  );

  it('leaves a request within the enabled user scopes unchanged', async () => {
    await expectUnchanged({ ...request, scope: 'openid profile email read:data' });
  });

  it('reads no settings for a request without user scopes', async () => {
    await expectUnchanged({ ...request, scope: 'openid offline_access read:data' });
    expect(getCimdConfig).not.toHaveBeenCalled();
  });

  it('leaves a registered application request unchanged', async () => {
    await expectUnchanged({ ...request, client_id: 'registered-app-id' });
    expect(getCimdConfig).not.toHaveBeenCalled();
  });

  it('leaves the request unchanged while CIMD is disabled for the tenant', async () => {
    await expectUnchanged(request, { cimdEnabled: false });
    expect(getCimdConfig).not.toHaveBeenCalled();
  });

  it('leaves other endpoints unchanged', async () => {
    await expectUnchanged(request, { path: '/token' });
    expect(getCimdConfig).not.toHaveBeenCalled();
  });
});
