import { appInsights } from '@logto/app-insights/node';
import { LogResult, type ExceptionHookEvent } from '@logto/schemas';

import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { MockQueries } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import { createAuthorizationSuccessListener, type TriggerEvent } from './authorization-success.js';

const { jest } = import.meta;

const createMockAuthorizationSuccessContext = ({
  userId = 'user-id',
  clientId = 'client-id',
  maxAllowedGrants,
}: {
  userId?: string;
  clientId?: string;
  maxAllowedGrants?: number;
}) => ({
  ...createContextWithRouteParameters(),
  ...createMockLogContext(),
  ip: '127.0.0.1',
  headers: { 'user-agent': 'test-agent' },
  get: (field: string) => (field === 'user-agent' ? 'test-agent' : undefined),
  oidc: {
    entities: {
      Account: { accountId: userId },
      Client: { clientId },
      Session: { jti: 'session-jti' },
      Interaction: { jti: 'interaction-jti' },
    },
    session: { accountId: userId },
    client: { clientId, metadata: () => ({ maxAllowedGrants }) },
  },
});

const createMockProvider = () => {
  const revokeByGrantId = jest.fn(async (grantId: string) => grantId);
  const destroy = jest.fn(async (grantId: string) => grantId);
  const findByUid = jest.fn<
    Promise<
      | {
          accountId?: string;
          authorizations?: Record<string, { grantId?: string }>;
          resetIdentifier: () => void;
          persist: () => Promise<void>;
        }
      | undefined
    >,
    [string]
  >();

  return {
    provider: {
      AccessToken: { revokeByGrantId },
      RefreshToken: { revokeByGrantId },
      AuthorizationCode: { revokeByGrantId },
      DeviceCode: { revokeByGrantId },
      BackchannelAuthenticationRequest: { revokeByGrantId },
      Grant: { adapter: { consume: jest.fn(), destroy } },
      Session: { findByUid },
    },
    revokeByGrantId,
    destroy,
    findByUid,
  };
};

describe('createAuthorizationSuccessListener', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('should ignore when maxAllowedGrants is not configured', async () => {
    const { provider, revokeByGrantId, destroy } = createMockProvider();
    const findUserGrantsByClientId = jest.fn(async () => []);

    const listener = createAuthorizationSuccessListener(
      // @ts-expect-error Provider mock is enough for unit test
      provider,
      new MockQueries({
        oidcModelInstances: {
          findUserGrantsByClientId,
          findUserActiveSessionUidByGrantId: jest.fn(async () => null),
        },
      })
    );

    const context = createMockAuthorizationSuccessContext({});
    // @ts-expect-error Context mock is enough for unit test
    await listener(context);

    expect(findUserGrantsByClientId).not.toHaveBeenCalled();
    expect(revokeByGrantId).not.toHaveBeenCalled();
    expect(destroy).not.toHaveBeenCalled();
  });

  it('should revoke oldest grants when active grants exceed maxAllowedGrants', async () => {
    const { provider, revokeByGrantId, destroy } = createMockProvider();
    const triggerEvent = jest.fn<Promise<void>, Parameters<TriggerEvent>>().mockResolvedValue();
    const findUserGrantsByClientId = jest.fn(async () => [
      {
        id: 'grant-3',
        payload: {
          exp: 999_999_999,
          iat: 30,
          jti: 'grant-jti-3',
          kind: 'Grant',
          clientId: 'client-id',
          accountId: 'user-id',
        },
        expiresAt: Date.now() + 1000,
        consumedAt: null,
      },
      {
        id: 'grant-1',
        payload: {
          exp: 999_999_999,
          iat: 10,
          jti: 'grant-jti-1',
          kind: 'Grant',
          clientId: 'client-id',
          accountId: 'user-id',
        },
        expiresAt: Date.now() + 1000,
        consumedAt: null,
      },
      {
        id: 'grant-2',
        payload: {
          exp: 999_999_999,
          iat: 20,
          jti: 'grant-jti-2',
          kind: 'Grant',
          clientId: 'client-id',
          accountId: 'user-id',
        },
        expiresAt: Date.now() + 1000,
        consumedAt: null,
      },
    ]);

    const listener = createAuthorizationSuccessListener(
      // @ts-expect-error Provider mock is enough for unit test
      provider,
      new MockQueries({
        oidcModelInstances: {
          findUserGrantsByClientId,
          findUserActiveSessionUidByGrantId: jest.fn(async () => null),
        },
      }),
      triggerEvent
    );

    const context = createMockAuthorizationSuccessContext({ maxAllowedGrants: 1 });
    // @ts-expect-error Context mock is enough for unit test
    await listener(context);

    expect(revokeByGrantId).toHaveBeenCalledTimes(10);
    expect(revokeByGrantId).toHaveBeenCalledWith('grant-1');
    expect(revokeByGrantId).toHaveBeenCalledWith('grant-2');
    expect(revokeByGrantId).not.toHaveBeenCalledWith('grant-3');
    expect(destroy).toHaveBeenCalledTimes(2);
    expect(destroy).toHaveBeenCalledWith('grant-1');
    expect(destroy).toHaveBeenCalledWith('grant-2');
    expect(triggerEvent).toHaveBeenCalledTimes(1);
    expect(triggerEvent.mock.calls[0]?.[2].revokedGrantIds).toEqual(['grant-1', 'grant-2']);
    expect(context.createLog).toHaveBeenCalledTimes(1);
    expect(context.createLog).toHaveBeenCalledWith('RevokeGrants');
    expect(context.mockAppend).toHaveBeenCalledWith({
      applicationId: 'client-id',
      applicationSecret: undefined,
      userId: 'user-id',
      sessionId: 'session-jti',
      interactionId: 'interaction-jti',
      revokeGrantIds: ['grant-1', 'grant-2'],
      reason: 'maxAllowedGrants limit reached',
      params: undefined,
    });
  });

  describe('grants pending cleanup', () => {
    const expiresAt = Date.now() + 3_600_000;
    const active = {
      id: 'grant-1',
      payload: {
        exp: Math.floor(expiresAt / 1000),
        iat: 10,
        jti: 'grant-jti-1',
        kind: 'Grant',
        clientId: 'client-id',
        accountId: 'user-id',
      },
      expiresAt,
      consumedAt: null,
    };
    const pending = {
      ...active,
      id: 'pending',
      payload: { ...active.payload, iat: 20, jti: 'pending' },
      consumedAt: Date.now(),
    };
    const { provider, destroy, revokeByGrantId } = createMockProvider();
    const findUserGrantsByClientId = jest.fn(async () => [active, pending]);
    const findUserActiveSessionUidByGrantId = jest.fn(async () => null);
    const triggerEvent = jest.fn<Promise<void>, Parameters<TriggerEvent>>().mockResolvedValue();
    const listener = createAuthorizationSuccessListener(
      // @ts-expect-error Provider mock is enough for unit test
      provider,
      new MockQueries({
        oidcModelInstances: { findUserGrantsByClientId, findUserActiveSessionUidByGrantId },
      }),
      triggerEvent
    );

    it('does not count a newer pending grant or retry its cleanup at the limit', async () => {
      const context = createMockAuthorizationSuccessContext({ maxAllowedGrants: 1 });
      // @ts-expect-error Context mock is enough for unit test
      await listener(context);

      expect(provider.Grant.adapter.consume).not.toHaveBeenCalled();
      expect(revokeByGrantId).not.toHaveBeenCalled();
      expect(destroy).not.toHaveBeenCalled();
      expect(findUserActiveSessionUidByGrantId).not.toHaveBeenCalled();
      expect(context.createLog).not.toHaveBeenCalled();
      expect(triggerEvent).not.toHaveBeenCalled();
    });

    it('revokes only the oldest active grant and reports only active grants to the webhook', async () => {
      findUserGrantsByClientId.mockResolvedValueOnce([
        pending,
        { ...active, id: 'grant-2', payload: { ...active.payload, iat: 30, jti: 'grant-jti-2' } },
        active,
      ]);
      const context = createMockAuthorizationSuccessContext({ maxAllowedGrants: 1 });
      // @ts-expect-error Context mock is enough for unit test
      await listener(context);

      expect(destroy.mock.calls).toEqual([['grant-1']]);
      expect(findUserActiveSessionUidByGrantId.mock.calls).toEqual([['user-id', 'grant-1']]);
      expect(triggerEvent).toHaveBeenCalledTimes(1);
      expect(triggerEvent).toHaveBeenCalledWith(
        expect.anything(),
        'Grant.LimitExceeded' satisfies ExceptionHookEvent,
        expect.objectContaining({
          userId: 'user-id',
          applicationId: 'client-id',
          revokedGrantIds: ['grant-1'],
          maxAllowedGrants: 1,
          preRevocationActiveGrantCount: 2,
        }),
        { ip: '127.0.0.1', userAgent: 'test-agent' }
      );
    });
  });

  describe('grant limit webhook payload for a cimd client', () => {
    const cimdClientId = 'https://client.example.com/metadata.json';

    /**
     * No grant-ceiling source exists for CIMD clients today, so this locks the payload contract
     * for any future one: the identifier routes by namespace, keeping `applicationId`
     * registered-only by construction.
     */
    it('should attribute the identifier under the dedicated key', async () => {
      const { provider } = createMockProvider();
      const findUserGrantsByClientId = jest.fn(async () => [
        {
          id: 'grant-2',
          payload: {
            exp: 999_999_999,
            iat: 20,
            jti: 'grant-jti-2',
            kind: 'Grant',
            clientId: cimdClientId,
            accountId: 'user-id',
          },
          expiresAt: Date.now() + 1000,
          consumedAt: null,
        },
        {
          id: 'grant-1',
          payload: {
            exp: 999_999_999,
            iat: 10,
            jti: 'grant-jti-1',
            kind: 'Grant',
            clientId: cimdClientId,
            accountId: 'user-id',
          },
          expiresAt: Date.now() + 1000,
          consumedAt: null,
        },
      ]);

      const triggerEvent = jest.fn<Promise<void>, Parameters<TriggerEvent>>(async () => {
        await Promise.resolve();
      });

      const listener = createAuthorizationSuccessListener(
        // @ts-expect-error Provider mock is enough for unit test
        provider,
        new MockQueries({
          oidcModelInstances: {
            findUserGrantsByClientId,
            findUserActiveSessionUidByGrantId: jest.fn(async () => null),
          },
        }),
        triggerEvent
      );

      const context = createMockAuthorizationSuccessContext({
        clientId: cimdClientId,
        maxAllowedGrants: 1,
      });
      // @ts-expect-error Context mock is enough for unit test
      await listener(context);

      expect(triggerEvent).toHaveBeenCalledTimes(1);
      const payload = triggerEvent.mock.calls[0]?.[2];
      expect(payload).toMatchObject({ cimdClientId, revokedGrantIds: ['grant-1'] });
      expect(payload).not.toHaveProperty('applicationId');
    });
  });

  it('should throw when grant query fails', async () => {
    const { provider, revokeByGrantId, destroy } = createMockProvider();
    const error = new Error('query failed');
    const findUserGrantsByClientId = jest.fn(async () => {
      throw error;
    });

    const listener = createAuthorizationSuccessListener(
      // @ts-expect-error Provider mock is enough for unit test
      provider,
      new MockQueries({
        oidcModelInstances: {
          findUserGrantsByClientId,
          findUserActiveSessionUidByGrantId: jest.fn(async () => null),
        },
      })
    );

    const context = createMockAuthorizationSuccessContext({ maxAllowedGrants: 1 });
    // @ts-expect-error Context mock is enough for unit test
    await expect(listener(context)).rejects.toThrow('query failed');

    expect(revokeByGrantId).not.toHaveBeenCalled();
    expect(destroy).not.toHaveBeenCalled();
  });

  it('should append log error and throw when revoke fails', async () => {
    const { provider, revokeByGrantId } = createMockProvider();
    revokeByGrantId.mockRejectedValue(new Error('revoke failed'));
    const findUserGrantsByClientId = jest.fn(async () => [
      {
        id: 'grant-1',
        payload: {
          exp: 999_999_999,
          iat: 10,
          jti: 'grant-jti-1',
          kind: 'Grant',
          clientId: 'client-id',
          accountId: 'user-id',
        },
        expiresAt: Date.now() + 1000,
        consumedAt: null,
      },
    ]);
    const listener = createAuthorizationSuccessListener(
      // @ts-expect-error Provider mock is enough for unit test
      provider,
      new MockQueries({
        oidcModelInstances: {
          findUserGrantsByClientId,
          findUserActiveSessionUidByGrantId: jest.fn(async () => null),
        },
      })
    );

    const context = createMockAuthorizationSuccessContext({ maxAllowedGrants: 0 });
    const trackException = jest
      .spyOn(appInsights, 'trackException')
      .mockImplementation(async () => {
        await Promise.resolve();
      });

    // @ts-expect-error Context mock is enough for unit test
    await expect(listener(context)).rejects.toThrow('Failed to revoke grant.');

    expect(context.createLog).toHaveBeenCalledWith('RevokeGrants');
    expect(context.mockAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        result: LogResult.Error,
      })
    );
    expect(trackException).toHaveBeenCalled();
  });

  it('should append log error and throw when session cleanup fails', async () => {
    const { provider, findByUid } = createMockProvider();
    const findUserGrantsByClientId = jest.fn(async () => [
      {
        id: 'grant-1',
        payload: {
          exp: 999_999_999,
          iat: 10,
          jti: 'grant-jti-1',
          kind: 'Grant',
          clientId: 'client-id',
          accountId: 'user-id',
        },
        expiresAt: Date.now() + 1000,
        consumedAt: null,
      },
    ]);

    findByUid.mockResolvedValueOnce({
      accountId: 'user-id',
      authorizations: { app1: { grantId: 'grant-1' } },
      resetIdentifier: jest.fn(),
      persist: jest.fn(async () => {
        throw new Error('persist failed');
      }),
    });

    const listener = createAuthorizationSuccessListener(
      // @ts-expect-error Provider mock is enough for unit test
      provider,
      new MockQueries({
        oidcModelInstances: {
          findUserGrantsByClientId,
          findUserActiveSessionUidByGrantId: jest.fn(async () => ({ sessionUid: 'session-1' })),
        },
      })
    );
    const context = createMockAuthorizationSuccessContext({ maxAllowedGrants: 0 });
    const trackException = jest
      .spyOn(appInsights, 'trackException')
      .mockImplementation(async () => {
        await Promise.resolve();
      });

    // @ts-expect-error Context mock is enough for unit test
    await expect(listener(context)).rejects.toThrow('Failed to revoke grant.');
    expect(context.createLog).toHaveBeenCalledWith('RevokeGrants');
    expect(context.mockAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        result: LogResult.Error,
      })
    );
    expect(trackException).toHaveBeenCalled();
  });
});
