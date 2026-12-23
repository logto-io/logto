import { ApplicationType } from '@logto/schemas';
import { renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import useApplicationsData from './use-application-data';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));

beforeEach(resetMockEnv);

const renderList = async (entry: string, isThirdParty = false) => {
  const app = { id: 'reader', branding: { logoUrl: 'https://example.com/logo.png' } };
  const fetcher = jest.fn(async (key: string) =>
    key === 'api/configs/cimd' ? { enabled: true } : [[app], 21]
  );
  const { result } = renderHook(() => useApplicationsData(isThirdParty), {
    wrapper: ({ children }) => (
      <SWRConfig value={{ provider: () => new Map(), fetcher }}>
        <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
      </SWRConfig>
    ),
  });

  await waitFor(() => {
    expect(result.current.data).toEqual([[app], 21]);
  });
  return fetcher.mock.calls.map(([key]) => key);
};

it.each([true, false])('requests branding on both tabs with dev features %s', async (enabled) => {
  mockEnv({ isDevFeaturesEnabled: enabled });
  const requests = await renderList('/?page=2');
  const branding = enabled ? '&includeBranding=true' : '';
  expect(requests).toEqual([
    `api/applications?page=2&page_size=20&isThirdParty=false${branding}`,
    `api/applications?page=1&page_size=20&isThirdParty=true${branding}`,
  ]);
});

it('keeps search and type on the active third-party page', async () => {
  mockEnv({ isDevFeaturesEnabled: true });
  const requests = await renderList(`/?page=2&keyword=read&type=${ApplicationType.SPA}`, true);
  expect(requests).toEqual([
    'api/applications?page=2&page_size=20&isThirdParty=true&search=%25read%25&types=SPA&includeBranding=true',
    'api/configs/cimd',
  ]);
});
