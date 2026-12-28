import { TenantTag } from '@logto/schemas';
import { act, renderHook } from '@testing-library/react';
import { useContext } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { defaultTenantResponse } from '@/consts';
import { type EnvTestUtils, mockEnv } from '@/test-utils/env';

import TenantsProvider, { TenantsContext } from './TenantsProvider';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));

const dev = { ...defaultTenantResponse, id: 'dev' };
const production = { ...defaultTenantResponse, id: 'prod', tag: TenantTag.Production };
const linkedProduction = { ...production, linkedTenant: dev };
const other = { ...dev, id: 'other', linkedTenant: { id: 'another-prod', regionName: 'JP' } };

it.each([
  { action: 'deleting', options: { isDeleted: true }, expected: production },
  { action: 'leaving', options: undefined, expected: linkedProduction },
])('updates the remaining tenant links after $action a tenant', ({ options, expected }) => {
  mockEnv({ isCloud: true, isDevFeaturesEnabled: true });
  const { result } = renderHook(() => useContext(TenantsContext), {
    wrapper: ({ children }) => (
      <MemoryRouter>
        <TenantsProvider>{children}</TenantsProvider>
      </MemoryRouter>
    ),
  });

  act(() => {
    result.current.resetTenants([linkedProduction, { ...dev, linkedTenant: production }, other]);
  });
  act(() => {
    result.current.removeTenant(dev.id, options);
  });
  expect(result.current.tenants).toEqual([expected, other]);
});
