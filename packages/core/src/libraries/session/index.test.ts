import { SessionGrantRevokeTarget, type UserApplicationConsent } from '@logto/schemas';
import type { Provider } from 'oidc-provider';

import RequestError from '#src/errors/RequestError/index.js';
import { type ApplicationGrantInstance } from '#src/queries/oidc-model-instance.js';
import type Queries from '#src/tenants/Queries.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import { createSessionLibrary } from './index.js';

const { jest } = import.meta;

describe('findUserApplicationGrants', () => {
  const findUserRegisteredApplicationGrants = jest.fn<
    Promise<ApplicationGrantInstance[]>,
    [string, ('firstParty' | 'thirdParty')?]
  >(async () => []);
  const findUserCimdGrants = jest.fn<Promise<ApplicationGrantInstance[]>, [string]>(async () => []);
  const findApplicationConsentsByUserId = jest.fn<Promise<UserApplicationConsent[]>, [string]>(
    async () => []
  );
  const findApplicationsByUserId = jest.fn<
    Promise<Array<UserApplicationConsent['application']>>,
    [string]
  >(async () => []);

  const sessionLibrary = createSessionLibrary({
    applications: {
      userConsentOrganizations: { findApplicationConsentsByUserId },
      userConsentUsers: { findApplicationsByUserId },
    },
    oidcModelInstances: { findUserRegisteredApplicationGrants, findUserCimdGrants },
  } as unknown as Queries);

  const basePayload = {
    exp: 1_700_000_600,
    iat: 1_700_000_000,
    jti: 'jti',
    kind: 'Grant',
    accountId: 'user-alice',
  } as const;

  const registeredGrantRow = {
    id: 'grant-taskboard-laptop',
    payload: { ...basePayload, clientId: 'app-taskboard' },
    expiresAt: 1_700_000_600_000,
    application: { id: 'app-taskboard', name: 'TaskBoard' },
  };

  beforeEach(() => {
    setDevFeaturesEnabled(true);
  });

  afterEach(() => {
    resetDevFeaturesEnabled();
    jest.clearAllMocks();
  });

  it('should merge consents by app ID and sort by name then ID without active grants', async () => {
    const organizations = [{ id: 'org-marketing', name: 'Marketing' }];
    const taskBoard = { application: registeredGrantRow.application, organizations };
    const wiki = { application: { id: 'app-wiki', name: 'Wiki' }, organizations };
    const anotherWiki = { id: 'app-another-wiki', name: 'Wiki' };
    findApplicationConsentsByUserId.mockResolvedValueOnce([taskBoard, wiki]);
    findApplicationsByUserId.mockResolvedValueOnce([anotherWiki, taskBoard.application]);

    await expect(
      sessionLibrary.findUserApplicationGrants('user-alice', 'thirdParty')
    ).resolves.toEqual({
      grants: [],
      applicationConsents: [taskBoard, { application: anotherWiki, organizations: [] }, wiki],
    });
    expect(findApplicationConsentsByUserId).toHaveBeenCalledWith('user-alice');
    expect(findUserRegisteredApplicationGrants).toHaveBeenCalledWith('user-alice', 'thirdParty');
    expect(findUserCimdGrants).toHaveBeenCalledWith('user-alice');
  });

  it('should append cimd grants after the registered ones', async () => {
    const cimdClientId = 'https://client.example.com/oauth/metadata.json';
    const cimdGrantRow = {
      id: 'cimd-grant-id',
      payload: { ...basePayload, clientId: cimdClientId },
      expiresAt: 1_700_000_600_000,
      application: { id: cimdClientId, name: 'Example App' },
    };

    findUserRegisteredApplicationGrants.mockResolvedValueOnce([registeredGrantRow]);
    findUserCimdGrants.mockResolvedValueOnce([cimdGrantRow]);

    await expect(sessionLibrary.findUserApplicationGrants('user-alice')).resolves.toEqual({
      grants: [registeredGrantRow, cimdGrantRow],
      applicationConsents: [],
    });
  });

  it('should skip CIMD and consent queries for the first-party filter', async () => {
    await expect(
      sessionLibrary.findUserApplicationGrants('user-alice', 'firstParty')
    ).resolves.toStrictEqual({ grants: [] });

    expect(findUserCimdGrants).not.toHaveBeenCalled();
    expect(findApplicationConsentsByUserId).not.toHaveBeenCalled();
    expect(findApplicationsByUserId).not.toHaveBeenCalled();
    expect(findUserRegisteredApplicationGrants).toHaveBeenCalledWith('user-alice', 'firstParty');
  });

  it('should skip consent queries when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    findUserRegisteredApplicationGrants.mockResolvedValueOnce([registeredGrantRow]);

    await expect(
      sessionLibrary.findUserApplicationGrants('user-alice', 'thirdParty')
    ).resolves.toStrictEqual({ grants: [registeredGrantRow] });
    expect(findApplicationConsentsByUserId).not.toHaveBeenCalled();
    expect(findApplicationsByUserId).not.toHaveBeenCalled();
  });

  it('should throw a server error on an invalid grant payload', async () => {
    findUserRegisteredApplicationGrants.mockResolvedValueOnce([
      {
        ...registeredGrantRow,
        // Missing the required `clientId` field.
        payload: { ...basePayload },
      },
    ]);

    await expect(sessionLibrary.findUserApplicationGrants('user-alice')).rejects.toThrow(
      RequestError
    );
  });
});

describe('revokeSessionAssociatedGrants', () => {
  const revokeAccessTokenByGrantId = jest.fn(async () => 'ok');
  const revokeRefreshTokenByGrantId = jest.fn(async () => 'ok');
  const revokeAuthorizationCodeByGrantId = jest.fn(async () => 'ok');
  const revokeDeviceCodeByGrantId = jest.fn(async () => 'ok');
  const revokeBackchannelAuthenticationRequestByGrantId = jest.fn(async () => 'ok');
  const destroyGrant = jest.fn(async () => 'ok');

  const provider = {
    AccessToken: { revokeByGrantId: revokeAccessTokenByGrantId },
    RefreshToken: { revokeByGrantId: revokeRefreshTokenByGrantId },
    AuthorizationCode: { revokeByGrantId: revokeAuthorizationCodeByGrantId },
    DeviceCode: { revokeByGrantId: revokeDeviceCodeByGrantId },
    BackchannelAuthenticationRequest: {
      revokeByGrantId: revokeBackchannelAuthenticationRequestByGrantId,
    },
    Grant: { adapter: { consume: jest.fn(), destroy: destroyGrant } },
  } as unknown as Provider;

  const findApplicationsByIds = jest.fn<
    Promise<Array<{ id: string; isThirdParty: boolean }>>,
    [string[]]
  >(async () => []);

  const sessionLibrary = createSessionLibrary({
    applications: { findApplicationsByIds },
    oidcSessionExtensions: {
      findUserActiveSessionsWithExtensions: jest.fn(async () => []),
      findUserActiveSessionWithExtension: jest.fn(async () => null),
    },
  } as unknown as Queries);

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should revoke all grants when revokeAllGrants is true', async () => {
    await sessionLibrary.revokeSessionAssociatedGrants({
      provider,
      authorizations: {
        app1: { grantId: 'grant-1' },
        app2: { grantId: 'grant-2' },
        app3: {},
      },
      target: SessionGrantRevokeTarget.All,
    });

    expect(findApplicationsByIds).not.toHaveBeenCalled();
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledTimes(2);
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledWith('grant-1');
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledWith('grant-2');
    expect(revokeRefreshTokenByGrantId).toHaveBeenCalledTimes(2);
    expect(revokeAuthorizationCodeByGrantId).toHaveBeenCalledTimes(2);
    expect(revokeDeviceCodeByGrantId).toHaveBeenCalledTimes(2);
    expect(revokeBackchannelAuthenticationRequestByGrantId).toHaveBeenCalledTimes(2);
    expect(destroyGrant).toHaveBeenCalledTimes(2);
  });

  it('retries a failed grant cleanup from the session authorizations', async () => {
    const request = {
      provider,
      authorizations: { app1: { grantId: 'grant-1' } },
      target: SessionGrantRevokeTarget.All,
    };
    revokeRefreshTokenByGrantId.mockRejectedValueOnce(new Error('refresh revoke failed'));

    await expect(sessionLibrary.revokeSessionAssociatedGrants(request)).rejects.toMatchObject({
      code: 'oidc.failed_to_revoke_grant',
    });
    expect(destroyGrant).not.toHaveBeenCalled();

    await sessionLibrary.revokeSessionAssociatedGrants(request);
    expect(revokeRefreshTokenByGrantId).toHaveBeenCalledTimes(2);
    expect(destroyGrant).toHaveBeenCalledWith('grant-1');
  });

  it('should revoke first-party grants only when revokeFirstPartyAppGrants is true', async () => {
    findApplicationsByIds.mockResolvedValueOnce([
      { id: 'first-party-app', isThirdParty: false },
      { id: 'third-party-app', isThirdParty: true },
    ]);

    await sessionLibrary.revokeSessionAssociatedGrants({
      provider,
      authorizations: {
        'first-party-app': { grantId: 'grant-1' },
        'third-party-app': { grantId: 'grant-2' },
        'unknown-app': { grantId: 'grant-3' },
      },
      target: SessionGrantRevokeTarget.FirstParty,
    });

    expect(findApplicationsByIds).toHaveBeenCalledWith([
      'first-party-app',
      'third-party-app',
      'unknown-app',
    ]);
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledTimes(1);
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledWith('grant-1');
    expect(revokeRefreshTokenByGrantId).toHaveBeenCalledTimes(1);
    expect(revokeAuthorizationCodeByGrantId).toHaveBeenCalledTimes(1);
    expect(revokeDeviceCodeByGrantId).toHaveBeenCalledTimes(1);
    expect(revokeBackchannelAuthenticationRequestByGrantId).toHaveBeenCalledTimes(1);
    expect(destroyGrant).toHaveBeenCalledTimes(1);
  });

  it('should revoke built-in client grants for the first-party target', async () => {
    await sessionLibrary.revokeSessionAssociatedGrants({
      provider,
      authorizations: {
        'account-center': { grantId: 'grant-1' },
        'demo-app': { grantId: 'grant-2' },
        'device-demo-app': { grantId: 'grant-3' },
        'unknown-app': { grantId: 'grant-4' },
      },
      target: SessionGrantRevokeTarget.FirstParty,
    });

    expect(revokeAccessTokenByGrantId).toHaveBeenCalledTimes(3);
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledWith('grant-1');
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledWith('grant-2');
    expect(revokeAccessTokenByGrantId).toHaveBeenCalledWith('grant-3');
    expect(revokeRefreshTokenByGrantId).toHaveBeenCalledTimes(3);
    expect(revokeAuthorizationCodeByGrantId).toHaveBeenCalledTimes(3);
    expect(destroyGrant).toHaveBeenCalledTimes(3);
  });

  it('should not revoke grants when no authorizations are found', async () => {
    await sessionLibrary.revokeSessionAssociatedGrants({
      provider,
      authorizations: {},
      target: SessionGrantRevokeTarget.FirstParty,
    });

    expect(findApplicationsByIds).not.toHaveBeenCalled();
    expect(revokeAccessTokenByGrantId).not.toHaveBeenCalled();
    expect(revokeRefreshTokenByGrantId).not.toHaveBeenCalled();
    expect(revokeAuthorizationCodeByGrantId).not.toHaveBeenCalled();
    expect(revokeDeviceCodeByGrantId).not.toHaveBeenCalled();
    expect(revokeBackchannelAuthenticationRequestByGrantId).not.toHaveBeenCalled();
    expect(destroyGrant).not.toHaveBeenCalled();
  });
});

describe('removeUserSessionAuthorizationByGrantId', () => {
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
  const resetIdentifier = jest.fn();
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  const persist = jest.fn(async () => {});
  const findUserActiveSessionUidByGrantId = jest.fn<
    Promise<{ sessionUid: string } | undefined>,
    [string, string]
  >();

  const provider = {
    Session: { findByUid },
  } as unknown as Provider;

  const sessionLibrary = createSessionLibrary({
    oidcModelInstances: {
      findUserActiveSessionUidByGrantId,
    },
    oidcSessionExtensions: {
      findUserActiveSessionsWithExtensions: jest.fn(async () => []),
      findUserActiveSessionWithExtension: jest.fn(async () => null),
    },
  } as unknown as Queries);

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should remove matching authorization and persist session without resetting its identifier', async () => {
    findUserActiveSessionUidByGrantId.mockResolvedValueOnce({ sessionUid: 'session-id' });
    findByUid.mockResolvedValueOnce({
      accountId: 'user-id',
      authorizations: { app1: { grantId: 'grant-id' }, app2: { grantId: 'grant-2' } },
      resetIdentifier,
      persist,
    });

    await sessionLibrary.removeUserSessionAuthorizationByGrantId(provider, 'user-id', 'grant-id');

    expect(findUserActiveSessionUidByGrantId).toHaveBeenCalledWith('user-id', 'grant-id');
    expect(findByUid).toHaveBeenCalledWith('session-id');
    // Rotating the identifier would orphan the browser session cookie and silently
    // drop the browser's SSO session; grant revocation must keep the session alive.
    expect(resetIdentifier).not.toHaveBeenCalled();
    expect(persist).toHaveBeenCalled();
  });

  it('should skip if no active session reference found', async () => {
    // eslint-disable-next-line unicorn/no-useless-undefined
    findUserActiveSessionUidByGrantId.mockResolvedValueOnce(undefined);

    await sessionLibrary.removeUserSessionAuthorizationByGrantId(provider, 'user-id', 'grant-id');

    expect(findByUid).not.toHaveBeenCalled();
    expect(resetIdentifier).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
  });
});

describe('removeUserSessionAuthorizationsByGrantIds', () => {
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
  const findUserActiveSessionUidByGrantId = jest.fn<
    Promise<{ sessionUid: string } | undefined>,
    [string, string]
  >();

  const provider = {
    Session: { findByUid },
  } as unknown as Provider;

  const sessionLibrary = createSessionLibrary({
    oidcModelInstances: {
      findUserActiveSessionUidByGrantId,
    },
    oidcSessionExtensions: {
      findUserActiveSessionsWithExtensions: jest.fn(async () => []),
      findUserActiveSessionWithExtension: jest.fn(async () => null),
    },
  } as unknown as Queries);

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should cleanup multiple grantIds in one session with one persist', async () => {
    const resetIdentifier = jest.fn();
    const persist = jest.fn(async () => {
      await Promise.resolve();
    });

    findUserActiveSessionUidByGrantId
      .mockResolvedValueOnce({ sessionUid: 'session-1' })
      .mockResolvedValueOnce({ sessionUid: 'session-1' });
    findByUid.mockResolvedValueOnce({
      accountId: 'user-id',
      authorizations: {
        app1: { grantId: 'grant-1' },
        app2: { grantId: 'grant-2' },
        app3: { grantId: 'grant-3' },
      },
      resetIdentifier,
      persist,
    });

    const result = await sessionLibrary.removeUserSessionAuthorizationsByGrantIds(
      provider,
      'user-id',
      ['grant-1', 'grant-2']
    );

    expect(findUserActiveSessionUidByGrantId).toHaveBeenNthCalledWith(1, 'user-id', 'grant-1');
    expect(findUserActiveSessionUidByGrantId).toHaveBeenNthCalledWith(2, 'user-id', 'grant-2');
    expect(findByUid).toHaveBeenCalledTimes(1);
    expect(findByUid).toHaveBeenCalledWith('session-1');
    expect(resetIdentifier).not.toHaveBeenCalled();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      succeededGrantIds: ['grant-1', 'grant-2'],
      failedGrants: [],
    });
  });

  it('should return failed grantIds when session cleanup fails', async () => {
    const resetIdentifier1 = jest.fn();
    const persist1 = jest.fn(async () => {
      await Promise.resolve();
    });
    const resetIdentifier2 = jest.fn();
    const persist2 = jest.fn(async () => {
      throw new Error('persist failed');
    });

    findUserActiveSessionUidByGrantId
      .mockResolvedValueOnce({ sessionUid: 'session-1' })
      .mockResolvedValueOnce({ sessionUid: 'session-2' });
    findByUid
      .mockResolvedValueOnce({
        accountId: 'user-id',
        authorizations: { app1: { grantId: 'grant-1' } },
        resetIdentifier: resetIdentifier1,
        persist: persist1,
      })
      .mockResolvedValueOnce({
        accountId: 'user-id',
        authorizations: { app2: { grantId: 'grant-2' } },
        resetIdentifier: resetIdentifier2,
        persist: persist2,
      });

    const result = await sessionLibrary.removeUserSessionAuthorizationsByGrantIds(
      provider,
      'user-id',
      ['grant-1', 'grant-2']
    );

    expect(result.succeededGrantIds).toEqual(['grant-1']);
    expect(result.failedGrants).toHaveLength(1);
    expect(result.failedGrants[0]?.grantId).toBe('grant-2');
    expect(result.failedGrants[0]?.cause).toContain('persist failed');
  });
});
