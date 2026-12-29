import { act, renderHook } from '@testing-library/react';
import type * as React from 'react';

import useDomainSelection from './use-domain-selection';
import usePublicTenantEndpoint from './use-public-tenant-endpoint';

const mockEnabled = jest.fn(() => true);
const mockDomains = jest.fn((): string[] => []);
jest.mock('@/contexts/AppDataProvider', () => ({
  AppDataContext: jest.requireActual<typeof React>('react').createContext({
    tenantEndpoint: new URL('https://tenant.logto.app'),
  }),
}));
jest.mock('./use-custom-domain', () => jest.fn(() => ({ activeCustomDomains: mockDomains() })));
jest.mock('./use-default-domain', () => jest.fn(() => ({ isDefaultDomainEnabled: mockEnabled() })));

it('stops using the previously selected default domain when disabled', () => {
  mockDomains.mockReturnValue(['login.example.com']);
  mockEnabled.mockReturnValue(true);
  const { result, rerender } = renderHook(() => ({
    selection: useDomainSelection(),
    endpoint: usePublicTenantEndpoint(),
  }));
  act(() => {
    result.current.selection[1]('tenant.logto.app');
  });
  expect(result.current.selection[0]).toBe('tenant.logto.app');
  expect(result.current.endpoint?.host).toBe('tenant.logto.app');
  mockEnabled.mockReturnValue(false);
  rerender();
  expect(result.current.selection[0]).toBe('login.example.com');
  expect(result.current.endpoint?.host).toBe('login.example.com');

  mockDomains.mockReturnValue([]);
  rerender();
  expect(result.current.selection[0]).toBeUndefined();
  expect(result.current.endpoint).toBeUndefined();
});
