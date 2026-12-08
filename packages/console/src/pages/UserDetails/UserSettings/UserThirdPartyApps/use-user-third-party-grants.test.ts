import type { GetUserApplicationGrantsResponse } from '@logto/schemas';
import { act, renderHook } from '@testing-library/react';
import useSWR from 'swr';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import useUserThirdPartyGrants from './use-user-third-party-grants';

const mockDelete = jest.fn();
const mockPut = jest.fn();
const mockMutate = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('swr', () => jest.fn());
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({
    delete: mockDelete,
    put: mockPut,
  }),
}));

const cimdClientId = 'https://client.example.com/client-metadata.json';

const buildGrantPayload = (id: string, clientId: string, iat: number) => ({
  jti: id,
  kind: 'Grant' as const,
  accountId: 'user-1',
  clientId,
  iat,
  exp: 1_710_000_000,
});

const mockGrantsResponse: GetUserApplicationGrantsResponse = {
  grants: [
    {
      id: 'grant-1',
      payload: buildGrantPayload('grant-1', 'app-1', 1_700_000_200),
      expiresAt: 1_710_000_000,
      application: {
        id: 'app-1',
        name: 'Registered App',
      },
      organizations: [
        { id: 'org-1', name: 'Acme Corp' },
        { id: 'org-2', name: 'Beta Inc' },
      ],
    },
    {
      id: 'grant-2',
      payload: buildGrantPayload('grant-2', 'app-1', 1_700_000_100),
      expiresAt: 1_710_000_000,
      application: {
        id: 'app-1',
        name: 'Registered App',
      },
      organizations: [
        { id: 'org-2', name: 'Beta Inc' },
        { id: 'org-3', name: 'Gamma LLC' },
      ],
    },
    {
      id: 'grant-empty-org',
      payload: buildGrantPayload('grant-empty-org', 'app-empty-org', 1_700_000_050),
      expiresAt: 1_710_000_000,
      application: {
        id: 'app-empty-org',
        name: 'No Org App',
      },
      organizations: [],
    },
    {
      id: 'grant-cimd',
      payload: buildGrantPayload('grant-cimd', cimdClientId, 1_700_000_010),
      expiresAt: 1_710_000_000,
      application: {
        id: cimdClientId,
        name: 'Dynamic App',
      },
      organizations: [{ id: 'org-should-skip', name: 'Ignored Org' }],
    },
  ],
};

describe('useUserThirdPartyGrants', () => {
  beforeEach(() => {
    resetMockEnv();
    mockDelete.mockReset().mockResolvedValue(true);
    mockPut.mockReset().mockResolvedValue(true);
    mockMutate.mockReset().mockResolvedValue(true);

    jest.mocked(useSWR).mockReturnValue({
      data: mockGrantsResponse,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: mockMutate,
    });
  });

  it('merges organizations for registered apps and skips empty/CIMD when dev features are enabled', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    const { result } = renderHook(() => useUserThirdPartyGrants('user-1'));

    expect(result.current.rowData).toHaveLength(3);
    expect(result.current.rowData[0]).toMatchObject({
      applicationId: 'app-1',
      grantIds: ['grant-1', 'grant-2'],
      organizations: [
        { id: 'org-1', name: 'Acme Corp' },
        { id: 'org-2', name: 'Beta Inc' },
        { id: 'org-3', name: 'Gamma LLC' },
      ],
    });
    expect(result.current.rowData[1]?.organizations).toBeUndefined();
    expect(result.current.rowData[2]?.organizations).toBeUndefined();
  });

  it('omits organizations from rowData when dev features are disabled', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    const { result } = renderHook(() => useUserThirdPartyGrants('user-1'));

    expect(result.current.rowData[0]?.organizations).toBeUndefined();
  });

  it('revokes a single consented organization and refreshes SWR when dev features are enabled', async () => {
    mockEnv({ isDevFeaturesEnabled: true });

    const { result } = renderHook(() => useUserThirdPartyGrants('user/1'));

    const removed = await act(async () =>
      result.current.removeOrganizationConsent('app/1', 'org/1')
    );

    expect(removed).toBe(true);
    expect(mockDelete).toHaveBeenCalledWith(
      'api/applications/app%2F1/users/user%2F1/consent-organizations/org%2F1'
    );
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(result.current.removingOrganization).toBeUndefined();
  });

  it('returns false without refreshing SWR when single-organization revocation fails', async () => {
    mockEnv({ isDevFeaturesEnabled: true });
    mockDelete.mockRejectedValueOnce(new Error('network error'));

    const { result } = renderHook(() => useUserThirdPartyGrants('user-1'));

    const removed = await act(async () =>
      result.current.removeOrganizationConsent('app-1', 'org-1')
    );

    expect(removed).toBe(false);
    expect(mockMutate).not.toHaveBeenCalled();
    expect(result.current.removingOrganization).toBeUndefined();
  });

  it('skips single-organization revocation when dev features are disabled or app is CIMD', async () => {
    mockEnv({ isDevFeaturesEnabled: false });
    const { result: disabledResult } = renderHook(() => useUserThirdPartyGrants('user-1'));

    const disabledRemoved = await act(async () =>
      disabledResult.current.removeOrganizationConsent('app-1', 'org-1')
    );
    expect(disabledRemoved).toBe(false);

    mockEnv({ isDevFeaturesEnabled: true });
    const { result: cimdResult } = renderHook(() => useUserThirdPartyGrants('user-1'));

    const cimdRemoved = await act(async () =>
      cimdResult.current.removeOrganizationConsent(cimdClientId, 'org-1')
    );
    expect(cimdRemoved).toBe(false);
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('revokes grants and clears consented organizations for registered apps when dev features are enabled', async () => {
    mockEnv({ isDevFeaturesEnabled: true });

    const { result } = renderHook(() => useUserThirdPartyGrants('user-1'));
    const registeredApp = result.current.rowData[0];
    expect(registeredApp).toBeDefined();

    await act(async () => {
      if (registeredApp) {
        await result.current.removeByApplication(registeredApp);
      }
    });

    expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-1');
    expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-2');
    expect(mockPut).toHaveBeenCalledWith(
      'api/applications/app-1/users/user-1/consent-organizations',
      { json: { organizationIds: [] } }
    );
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('skips clearing consented organizations on full-app removal for CIMD apps', async () => {
    mockEnv({ isDevFeaturesEnabled: true });

    const { result } = renderHook(() => useUserThirdPartyGrants('user-1'));
    const cimdApp = result.current.rowData[2];
    expect(cimdApp).toBeDefined();

    await act(async () => {
      if (cimdApp) {
        await result.current.removeByApplication(cimdApp);
      }
    });

    expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-cimd');
    expect(mockPut).not.toHaveBeenCalled();
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('preserves legacy full-app removal without clearing consented organizations when dev features are disabled', async () => {
    mockEnv({ isDevFeaturesEnabled: false });

    const { result } = renderHook(() => useUserThirdPartyGrants('user-1'));
    const registeredApp = result.current.rowData[0];
    expect(registeredApp).toBeDefined();

    await act(async () => {
      if (registeredApp) {
        await result.current.removeByApplication(registeredApp);
      }
    });

    expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-1');
    expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-2');
    expect(mockPut).not.toHaveBeenCalled();
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });
});
