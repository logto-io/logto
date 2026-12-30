import { TenantTag } from '@logto/schemas';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode, useContext } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';

import { defaultTenantResponse } from '@/consts';
import TenantsProvider, { TenantsContext } from '@/contexts/TenantsProvider';
import { type EnvTestUtils, mockEnv } from '@/test-utils/env';

import useDevRetainedUsers from './use-dev-retained-users';

const mockGet = jest.fn();
const mockGetTenants = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => ({ get: mockGet }) }));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({
  useCloudApi: () => ({
    get: async (path: string) =>
      path === '/api/tenants'
        ? mockGetTenants()
        : {
            regions: [
              { name: 'EU', isPrivate: false },
              { name: 'private', isPrivate: true },
            ],
          },
  }),
}));

const dev = { ...defaultTenantResponse, id: 'sandbox' };
const linked = { ...dev, linkedTenant: { id: 'production', regionName: 'JP' } };

const renderRetention = () =>
  renderHook(
    () => ({ resetTenants: useContext(TenantsContext).resetTenants, ...useDevRetainedUsers() }),
    {
      wrapper: ({ children }: { readonly children: ReactNode }) => (
        <MemoryRouter initialEntries={['/sandbox/users']}>
          <TenantsProvider>
            <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
              {children}
            </SWRConfig>
          </TenantsProvider>
        </MemoryRouter>
      ),
    }
  ).result;

beforeEach(() => {
  mockGet.mockReset();
  mockGetTenants.mockReset().mockResolvedValue([linked]);
  mockEnv({ isCloud: true });
});

it('follows the link without needing access to the production tenant and hides cached IDs on unlink', async () => {
  const userIds = Array.from({ length: 10 }, (_, index) => String(index));
  mockGet.mockResolvedValue({ json: async () => ({ userIds }) });
  const result = renderRetention();
  act(() => {
    result.current.resetTenants([dev]);
  });
  expect(mockGet).not.toHaveBeenCalled();

  act(() => {
    result.current.resetTenants([linked]);
  });
  await waitFor(() => {
    expect(result.current.userIds).toEqual(userIds);
  });
  expect(mockGet).toHaveBeenCalledWith('api/dev-retained-users');

  act(() => {
    result.current.resetTenants([dev]);
  });
  expect(result.current.userIds).toBeUndefined();
  expect(result.current.isLoading).toBe(false);
});

it('stops reading retained users when another admin unlinks the tenant', async () => {
  mockGet.mockResolvedValue({ json: async () => ({ userIds: ['alice'] }) });
  const result = renderRetention();
  act(() => {
    result.current.resetTenants([linked]);
  });
  await waitFor(() => {
    expect(result.current.userIds).toEqual(['alice']);
  });

  mockGetTenants.mockResolvedValue([dev]);
  await act(async () => {
    await result.current.mutate();
  });
  expect(result.current.userIds).toBeUndefined();
  expect(mockGet).toHaveBeenCalledTimes(1);
});

it('hides cached retention data after a failed refresh and retries with the latest IDs', async () => {
  const failure = new Error('Failed to refresh retained users');
  mockGet
    .mockResolvedValueOnce({ json: async () => ({ userIds: ['alice'] }) })
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce({ json: async () => ({ userIds: ['bob'] }) });
  const result = renderRetention();
  act(() => {
    result.current.resetTenants([linked]);
  });
  await waitFor(() => {
    expect(result.current.userIds).toEqual(['alice']);
  });

  await act(async () => {
    await result.current.mutate();
  });
  expect(result.current.error).toBe(failure);
  expect(result.current.userIds).toBeUndefined();

  await act(async () => {
    await result.current.retry();
  });
  expect(result.current.error).toBeUndefined();
  expect(result.current.userIds).toEqual(['bob']);
});

it.each([
  ['production', { ...linked, tag: TenantTag.Production }, true],
  ['private region', { ...linked, regionName: 'private' }, true],
  ['unknown region', { ...linked, regionName: 'unknown' }, true],
  ['self-hosted', { ...linked, id: defaultTenantResponse.id }, false],
] as const)('skips retention requests for %s', async (_, tenant, isCloud) => {
  mockEnv({ isCloud });
  const result = renderRetention();
  act(() => {
    result.current.resetTenants([tenant]);
  });
  await waitFor(() => {
    expect(result.current.isLoading).toBe(false);
  });
  expect(mockGetTenants).not.toHaveBeenCalled();
  expect(mockGet).not.toHaveBeenCalled();
});
