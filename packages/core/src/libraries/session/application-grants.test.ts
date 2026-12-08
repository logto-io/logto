import type { Provider } from 'oidc-provider';

import { type ApplicationUserConsentOrganizationSummary } from '#src/queries/application-user-consent-organizations.js';
import {
  type ActiveApplicationGrantInstance,
  type ActiveGrantInstance,
  type ActiveRegisteredApplicationGrantInstance,
} from '#src/queries/oidc-model-instance.js';
import type Queries from '#src/tenants/Queries.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import { createSessionLibrary } from './index.js';

const { jest } = import.meta;

describe('findUserActiveApplicationGrants organization consent enrichment', () => {
  const findActiveApplicationGrants = jest.fn<
    Promise<ActiveRegisteredApplicationGrantInstance[]>,
    [string, ('firstParty' | 'thirdParty')?]
  >(async () => []);
  const findActiveCimdGrants = jest.fn<Promise<ActiveApplicationGrantInstance[]>, [string]>(
    async () => []
  );
  const findOrganizationsByApplicationIdsAndUserId = jest.fn<
    Promise<readonly ApplicationUserConsentOrganizationSummary[]>,
    [readonly string[], string]
  >(async () => []);

  const sessionLibrary = createSessionLibrary({
    applications: {
      userConsentOrganizations: {
        findOrganizationsByApplicationIdsAndUserId,
      },
    },
    oidcModelInstances: {
      findUserActiveApplicationGrants: findActiveApplicationGrants,
      findUserActiveCimdGrants: findActiveCimdGrants,
    },
    oidcSessionExtensions: {
      findUserActiveSessionsWithExtensions: jest.fn(async () => []),
      findUserActiveSessionWithExtension: jest.fn(async () => null),
    },
  } as unknown as Queries);

  const basePayload = {
    exp: 1_700_000_600,
    iat: 1_700_000_000,
    jti: 'jti',
    kind: 'Grant',
    accountId: 'user-id',
  } as const;

  const thirdPartyGrantRow: ActiveRegisteredApplicationGrantInstance = {
    id: 'grant-1',
    payload: { ...basePayload, clientId: 'app-1' },
    expiresAt: 1_700_000_600_000,
    isThirdParty: true,
    application: { id: 'app-1', name: 'App One' },
  };

  afterEach(() => {
    jest.clearAllMocks();
    resetDevFeaturesEnabled();
  });

  it('skips organization lookup and omits organizations when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    findActiveApplicationGrants.mockResolvedValueOnce([thirdPartyGrantRow]);

    const result = await sessionLibrary.findUserActiveApplicationGrants('user-id', 'thirdParty');

    expect(findOrganizationsByApplicationIdsAndUserId).not.toHaveBeenCalled();
    expect(result).toEqual([
      {
        id: 'grant-1',
        payload: { ...basePayload, clientId: 'app-1' },
        expiresAt: 1_700_000_600_000,
        application: { id: 'app-1', name: 'App One' },
      },
    ]);
    expect(Object.keys(result[0] ?? {})).not.toContain('organizations');
  });

  it('enriches registered third-party grants and omits organizations on first-party and CIMD grants', async () => {
    setDevFeaturesEnabled(true);
    const firstPartyGrantRow: ActiveRegisteredApplicationGrantInstance = {
      id: 'grant-1p',
      payload: { ...basePayload, clientId: 'app-1p' },
      expiresAt: 1_700_000_600_000,
      isThirdParty: false,
      application: { id: 'app-1p', name: 'First-Party App' },
    };
    const secondThirdPartyGrantRow: ActiveRegisteredApplicationGrantInstance = {
      id: 'grant-3p-2',
      payload: { ...basePayload, clientId: 'app-1' },
      expiresAt: 1_700_000_700_000,
      isThirdParty: true,
      application: { id: 'app-1', name: 'App One' },
    };
    const emptyOrgThirdPartyGrantRow: ActiveRegisteredApplicationGrantInstance = {
      id: 'grant-3p-empty',
      payload: { ...basePayload, clientId: 'app-2' },
      expiresAt: 1_700_000_600_000,
      isThirdParty: true,
      application: { id: 'app-2', name: 'App Two' },
    };
    const cimdClientId = 'https://client.example.com/oauth/metadata.json';
    const cimdGrantRow: ActiveApplicationGrantInstance = {
      id: 'cimd-grant-id',
      payload: { ...basePayload, clientId: cimdClientId },
      expiresAt: 1_700_000_600_000,
      application: { id: cimdClientId, name: 'Example App' },
    };

    findActiveApplicationGrants.mockResolvedValueOnce([
      firstPartyGrantRow,
      thirdPartyGrantRow,
      secondThirdPartyGrantRow,
      emptyOrgThirdPartyGrantRow,
    ]);
    findActiveCimdGrants.mockResolvedValueOnce([cimdGrantRow]);
    findOrganizationsByApplicationIdsAndUserId.mockResolvedValueOnce([
      { applicationId: 'app-1', id: 'org-1', name: 'Org One' },
      { applicationId: 'app-1', id: 'org-2', name: 'Org Two' },
    ]);

    const result = await sessionLibrary.findUserActiveApplicationGrants('user-id');

    expect(findOrganizationsByApplicationIdsAndUserId).toHaveBeenCalledTimes(1);
    expect(findOrganizationsByApplicationIdsAndUserId).toHaveBeenCalledWith(
      ['app-1', 'app-2'],
      'user-id'
    );
    expect(result).toEqual([
      {
        id: 'grant-1p',
        payload: { ...basePayload, clientId: 'app-1p' },
        expiresAt: 1_700_000_600_000,
        application: { id: 'app-1p', name: 'First-Party App' },
      },
      {
        id: 'grant-1',
        payload: { ...basePayload, clientId: 'app-1' },
        expiresAt: 1_700_000_600_000,
        application: { id: 'app-1', name: 'App One' },
        organizations: [
          { id: 'org-1', name: 'Org One' },
          { id: 'org-2', name: 'Org Two' },
        ],
      },
      {
        id: 'grant-3p-2',
        payload: { ...basePayload, clientId: 'app-1' },
        expiresAt: 1_700_000_700_000,
        application: { id: 'app-1', name: 'App One' },
        organizations: [
          { id: 'org-1', name: 'Org One' },
          { id: 'org-2', name: 'Org Two' },
        ],
      },
      {
        id: 'grant-3p-empty',
        payload: { ...basePayload, clientId: 'app-2' },
        expiresAt: 1_700_000_600_000,
        application: { id: 'app-2', name: 'App Two' },
        organizations: [],
      },
      cimdGrantRow,
    ]);
    expect(Object.keys(result[0] ?? {})).not.toContain('organizations');
    expect(Object.keys(result[4] ?? {})).not.toContain('organizations');
  });

  it('skips organization lookup when only CIMD or first-party grants are present', async () => {
    setDevFeaturesEnabled(true);
    const cimdClientId = 'https://client.example.com/oauth/metadata.json';
    const cimdGrantRow: ActiveApplicationGrantInstance = {
      id: 'cimd-grant-id',
      payload: { ...basePayload, clientId: cimdClientId },
      expiresAt: 1_700_000_600_000,
      application: { id: cimdClientId, name: 'Example App' },
    };

    findActiveApplicationGrants.mockResolvedValueOnce([]);
    findActiveCimdGrants.mockResolvedValueOnce([cimdGrantRow]);

    await expect(sessionLibrary.findUserActiveApplicationGrants('user-id')).resolves.toEqual([
      cimdGrantRow,
    ]);
    expect(findOrganizationsByApplicationIdsAndUserId).not.toHaveBeenCalled();

    findActiveApplicationGrants.mockResolvedValueOnce([
      { ...thirdPartyGrantRow, isThirdParty: false },
    ]);
    await sessionLibrary.findUserActiveApplicationGrants('user-id', 'firstParty');
    expect(findOrganizationsByApplicationIdsAndUserId).not.toHaveBeenCalled();
  });
});

describe('revokeUserApplicationGrants', () => {
  const revokeAccessTokenByGrantId = jest.fn(async () => 'ok');
  const revokeRefreshTokenByGrantId = jest.fn(async () => 'ok');
  const revokeAuthorizationCodeByGrantId = jest.fn(async () => 'ok');
  const revokeDeviceCodeByGrantId = jest.fn(async () => 'ok');
  const revokeBackchannelAuthenticationRequestByGrantId = jest.fn(async () => 'ok');
  const destroyGrant = jest.fn(async () => 'ok');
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

  const provider = {
    AccessToken: { revokeByGrantId: revokeAccessTokenByGrantId },
    RefreshToken: { revokeByGrantId: revokeRefreshTokenByGrantId },
    AuthorizationCode: { revokeByGrantId: revokeAuthorizationCodeByGrantId },
    DeviceCode: { revokeByGrantId: revokeDeviceCodeByGrantId },
    BackchannelAuthenticationRequest: {
      revokeByGrantId: revokeBackchannelAuthenticationRequestByGrantId,
    },
    Grant: { adapter: { destroy: destroyGrant } },
    Session: { findByUid },
  } as unknown as Provider;

  const findUserActiveGrantsByClientId = jest.fn<Promise<ActiveGrantInstance[]>, [string, string]>(
    async () => []
  );
  const findUserActiveSessionUidByGrantId = jest.fn<
    Promise<{ sessionUid: string } | undefined>,
    [string, string]
  >();
  const deleteByApplicationAndUser = jest.fn<Promise<void>, [string, string]>(async () => {
    await Promise.resolve();
  });

  const sessionLibrary = createSessionLibrary({
    applications: {
      userConsentOrganizations: {
        deleteByApplicationAndUser,
      },
    },
    oidcModelInstances: {
      findUserActiveGrantsByClientId,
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

  it('revokes all active grants, cleans up session authorizations, and deletes org consent rows', async () => {
    const persist = jest.fn(async () => {
      await Promise.resolve();
    });
    const resetIdentifier = jest.fn();

    findUserActiveGrantsByClientId.mockResolvedValueOnce([
      { id: 'grant-1', payload: {}, expiresAt: 1_700_000_600_000 },
      { id: 'grant-2', payload: {}, expiresAt: 1_700_000_700_000 },
    ]);
    findUserActiveSessionUidByGrantId
      .mockResolvedValueOnce({ sessionUid: 'session-1' })
      .mockResolvedValueOnce({ sessionUid: 'session-1' });
    findByUid.mockResolvedValueOnce({
      accountId: 'user-id',
      authorizations: {
        'app-1': { grantId: 'grant-1' },
        'app-other': { grantId: 'grant-other' },
      },
      resetIdentifier,
      persist,
    });

    await sessionLibrary.revokeUserApplicationGrants(provider, 'user-id', 'app-1');

    expect(findUserActiveGrantsByClientId).toHaveBeenCalledWith('user-id', 'app-1');
    expect(destroyGrant).toHaveBeenCalledTimes(2);
    expect(destroyGrant).toHaveBeenCalledWith('grant-1');
    expect(destroyGrant).toHaveBeenCalledWith('grant-2');
    expect(deleteByApplicationAndUser).toHaveBeenCalledWith('app-1', 'user-id');
    expect(findByUid).toHaveBeenCalledWith('session-1');
    expect(persist).toHaveBeenCalledTimes(1);
    expect(resetIdentifier).not.toHaveBeenCalled();
  });

  it('still deletes org consent rows when no active grants remain', async () => {
    findUserActiveGrantsByClientId.mockResolvedValueOnce([]);

    await sessionLibrary.revokeUserApplicationGrants(provider, 'user-id', 'app-1');

    expect(destroyGrant).not.toHaveBeenCalled();
    expect(findUserActiveSessionUidByGrantId).not.toHaveBeenCalled();
    expect(deleteByApplicationAndUser).toHaveBeenCalledWith('app-1', 'user-id');
  });

  it('skips org consent deletion for CIMD client identifiers', async () => {
    const cimdClientId = 'https://client.example.com/oauth/metadata.json';
    findUserActiveGrantsByClientId.mockResolvedValueOnce([
      { id: 'cimd-grant-1', payload: {}, expiresAt: 1_700_000_600_000 },
    ]);
    // eslint-disable-next-line unicorn/no-useless-undefined -- Jest requires an explicit resolved value for this typed mock.
    findUserActiveSessionUidByGrantId.mockResolvedValueOnce(undefined);

    await sessionLibrary.revokeUserApplicationGrants(provider, 'user-id', cimdClientId);

    expect(destroyGrant).toHaveBeenCalledWith('cimd-grant-1');
    expect(deleteByApplicationAndUser).not.toHaveBeenCalled();
  });

  it('still deletes org consent rows and throws failed_to_revoke_grant when a grant revocation fails', async () => {
    findUserActiveGrantsByClientId.mockResolvedValueOnce([
      { id: 'grant-1', payload: {}, expiresAt: 1_700_000_600_000 },
      { id: 'grant-2', payload: {}, expiresAt: 1_700_000_700_000 },
    ]);
    destroyGrant.mockRejectedValueOnce(new Error('destroy failed'));
    // eslint-disable-next-line unicorn/no-useless-undefined -- Jest requires an explicit resolved value for this typed mock.
    findUserActiveSessionUidByGrantId.mockResolvedValueOnce(undefined);

    await expect(
      sessionLibrary.revokeUserApplicationGrants(provider, 'user-id', 'app-1')
    ).rejects.toMatchObject({
      code: 'oidc.failed_to_revoke_grant',
      status: 500,
    });

    expect(deleteByApplicationAndUser).toHaveBeenCalledWith('app-1', 'user-id');
    expect(findUserActiveSessionUidByGrantId).toHaveBeenCalledWith('user-id', 'grant-2');
  });

  it('throws failed_to_cleanup_session_authorization when session cleanup fails', async () => {
    findUserActiveGrantsByClientId.mockResolvedValueOnce([
      { id: 'grant-1', payload: {}, expiresAt: 1_700_000_600_000 },
    ]);
    findUserActiveSessionUidByGrantId.mockResolvedValueOnce({ sessionUid: 'session-1' });
    findByUid.mockResolvedValueOnce({
      accountId: 'user-id',
      authorizations: { 'app-1': { grantId: 'grant-1' } },
      resetIdentifier: jest.fn(),
      persist: jest.fn(async () => {
        throw new Error('persist failed');
      }),
    });

    await expect(
      sessionLibrary.revokeUserApplicationGrants(provider, 'user-id', 'app-1')
    ).rejects.toMatchObject({
      code: 'oidc.failed_to_cleanup_session_authorization',
      status: 500,
    });

    expect(deleteByApplicationAndUser).toHaveBeenCalledWith('app-1', 'user-id');
  });
});
