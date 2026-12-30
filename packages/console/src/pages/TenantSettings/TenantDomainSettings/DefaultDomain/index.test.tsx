import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';
import { SWRConfig } from 'swr';

import useDefaultDomain from '@/hooks/use-default-domain';
import usePublicTenantEndpoint from '@/hooks/use-public-tenant-endpoint';

import DefaultDomain from '.';

const mockShow = jest.fn();
const mockGet = jest.fn();
const mockPut = jest.fn();
const mockDomains = jest.fn((): string[] => []);
const mockCanManage = jest.fn(() => true);

jest.mock('@/consts/env', () => ({ isCloud: true, isDevFeaturesEnabled: true }));
jest.mock('@/contexts/AppDataProvider', () => ({
  AppDataContext: jest.requireActual<typeof React>('react').createContext({
    tenantEndpoint: new URL('https://example.logto.app'),
  }),
}));
jest.mock('@/hooks/use-custom-domain', () =>
  jest.fn(() => ({ activeCustomDomains: mockDomains() }))
);
jest.mock('@/hooks/use-current-tenant-scopes', () =>
  jest.fn(() => ({
    access: { canManageTenant: mockCanManage() },
  }))
);
jest.mock('@/hooks/use-confirm-modal', () => ({ useConfirmModal: () => ({ show: mockShow }) }));
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: jest.fn(() => ({ get: mockGet, put: mockPut })),
  RequestError: class extends Error {
    constructor(readonly status: number) {
      super();
    }
  },
}));
jest.mock('@/ds-components/CopyToClipboard', () => jest.fn(() => null));

const wrapper = ({ children }: React.PropsWithChildren) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

const setup = async (enabled = true) => {
  mockGet.mockResolvedValue({ ok: true, json: async () => ({ isDefaultDomainEnabled: enabled }) });
  render(<DefaultDomain />, { wrapper });
  return screen.findByRole<HTMLInputElement>('checkbox');
};

beforeEach(() => {
  jest.clearAllMocks();
  mockDomains.mockReturnValue(['login.example.com']);
  mockCanManage.mockReturnValue(true);
  mockPut.mockImplementation((_, { json }) => ({ json: async () => json }));
});

it('requires a custom domain to disable', async () => {
  mockDomains.mockReturnValue([]);
  const toggle = await setup();
  expect(toggle.disabled).toBe(true);
});

it('does not allow a non-manager to change the setting', async () => {
  mockCanManage.mockReturnValue(false);
  const toggle = await setup();
  expect(toggle.disabled).toBe(true);
});

it('only changes the setting after confirmation', async () => {
  mockShow.mockResolvedValueOnce([false]).mockResolvedValueOnce([true]);
  const toggle = await setup();
  fireEvent.click(toggle);
  await waitFor(() => {
    expect(mockShow).toHaveBeenCalledTimes(1);
  });
  await waitFor(() => {
    expect(toggle.disabled).toBe(false);
  });
  expect(mockPut).not.toHaveBeenCalled();
  expect(toggle.checked).toBe(true);

  fireEvent.click(toggle);
  await waitFor(() => {
    expect(toggle.checked).toBe(false);
  });
  expect(mockPut).toHaveBeenCalledWith('api/domains/default/config', {
    json: { isDefaultDomainEnabled: false },
  });
});

it('can recover when all custom domains are unavailable', async () => {
  mockDomains.mockReturnValue([]);
  const toggle = await setup(false);
  fireEvent.click(toggle);
  await waitFor(() => {
    expect(toggle.checked).toBe(true);
  });
  expect(mockShow).not.toHaveBeenCalled();
});

it.each([404, 503])(
  'keeps the default endpoint while loading and after a %i response',
  async (status) => {
    mockGet.mockResolvedValue({ ok: false, status });
    const { result } = renderHook(
      () => ({
        ...useDefaultDomain(),
        host: usePublicTenantEndpoint()?.host,
      }),
      { wrapper }
    );
    expect(result.current.isLoading).toBe(true);
    expect(result.current.host).toBe('example.logto.app');
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.host).toBe('example.logto.app');
    expect(result.current.hasDefaultDomainControl).toBe(false);
  }
);

it('keeps using the custom domain if revalidation fails', async () => {
  mockGet
    .mockResolvedValueOnce({ ok: true, json: async () => ({ isDefaultDomainEnabled: false }) })
    .mockResolvedValue({ ok: false, status: 503 });
  const { result } = renderHook(
    () => ({
      ...useDefaultDomain(),
      host: usePublicTenantEndpoint()?.host,
    }),
    { wrapper }
  );
  await waitFor(() => {
    expect(result.current.host).toBe('login.example.com');
  });
  await act(async () => {
    await result.current.mutate();
  });
  expect(mockGet).toHaveBeenCalledTimes(2);
  expect(result.current.host).toBe('login.example.com');
});
