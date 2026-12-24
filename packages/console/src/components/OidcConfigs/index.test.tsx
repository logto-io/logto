import { runInThisContext } from 'node:vm';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TimeoutError } from 'ky';
import { toast } from 'react-hot-toast';
import ReactModal from 'react-modal';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SWRConfig, type SWRConfiguration } from 'swr';

import DemoAppEntry from '@/components/DemoAppEntry';
import { type EnvTestUtils, resetMockEnv } from '@/test-utils/env';

import OidcConfigs from '.';

const mockGet = jest.fn();
const mockPatch = jest.fn((_path: string, { json }: { json: unknown }) => ({
  json: async () => json,
}));

const mockPut = jest.fn((_path: string, { json }: { json: unknown }) => ({
  json: async () => json,
}));

jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ get: mockGet, patch: mockPatch, put: mockPut }),
}));
jest.mock('@/hooks/use-user-preferences', () => ({
  __esModule: true,
  default: () => ({ data: {} }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));
jest.mock('@/hooks/use-theme', () => jest.fn());
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getTo: (path: string) => `/tenant${path}` }),
}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('./SigningKeysFormCard', () => ({ __esModule: true, default: () => null }));
jest.mock('react-hot-toast', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const demoAppsPath = 'api/configs/demo-apps';
const sessionPath = 'api/configs/oidc/session';
const conformancePath = 'api/configs/oidc-conformance';

const fetchConfig = async (path: string) =>
  path === sessionPath ? { ttl: 604_800 } : { updatedAtInSeconds: true };

const fetchUpdatedConfig = async (path: string) =>
  path === sessionPath ? { ttl: 604_800 } : { updatedAtInSeconds: false };

const renderPage = (config: SWRConfiguration, withPreview = false) => {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <>
          <OidcConfigs />
          {withPreview && (
            <DemoAppEntry>
              {(isDemoDisabled) =>
                isDemoDisabled ? (
                  <button disabled type="button">
                    Preview
                  </button>
                ) : (
                  <a href="/demo-app">Preview</a>
                )
              }
            </DemoAppEntry>
          )}
        </>
      ),
    },
    { path: '/members', element: <div>Members</div> },
  ]);
  const { container } = render(
    <SWRConfig value={{ provider: () => new Map(), ...config }}>
      <RouterProvider router={router} />
    </SWRConfig>
  );
  ReactModal.setAppElement(container);
  return router;
};

const renderConfigs = (ttl = 1_209_637, fetcher?: typeof fetchConfig) => {
  const router = renderPage({
    fetcher,
    // Only refresh the seeded settings in tests that supply updated server data.
    revalidateOnMount: Boolean(fetcher),
    fallback: {
      [sessionPath]: { ttl },
      [conformancePath]: { updatedAtInSeconds: true },
      [demoAppsPath]: { enabled: true },
    },
  });

  return {
    router,
    demoToggle: screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'admin_console.oidc_configs.enable_demo_apps',
    }),
    toggle: screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'admin_console.oidc_configs.updated_at_in_seconds',
    }),
    ttlInput: screen.getByRole<HTMLInputElement>('textbox'),
    save: screen.getByRole('button', { name: 'admin_console.general.save_changes' }),
  };
};

describe('OIDC configs', () => {
  const originalRequest = globalThis.Request;

  beforeAll(() => {
    // JSDOM does not expose Request; use Node's native implementation for the data router.
    Reflect.set(globalThis, 'Request', runInThisContext('Request'));
  });

  afterAll(() => {
    Reflect.set(globalThis, 'Request', originalRequest);
  });

  beforeEach(() => {
    resetMockEnv();
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ ok: true, json: async () => ({ enabled: true }) });
  });

  it('waits for the demo setting before showing the form and retries on failure', async () => {
    mockGet.mockRejectedValueOnce(new Error('Failed to fetch demo apps'));
    renderPage(
      {
        fallback: {
          [sessionPath]: { ttl: 604_800 },
          [conformancePath]: { updatedAtInSeconds: true },
        },
        shouldRetryOnError: false,
      },
      true
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/demo-app');

    await screen.findByText('Failed to fetch demo apps');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/demo-app');
    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.retry' }));

    const ttlInput = await screen.findByRole<HTMLInputElement>('textbox');
    const toggle = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'admin_console.oidc_configs.enable_demo_apps',
    });
    expect(toggle.checked).toBe(true);
    expect(ttlInput.value).toBe('7');
    expect(screen.queryByText('Failed to fetch demo apps')).toBeNull();

    fireEvent.change(ttlInput, { target: { value: '21' } });
    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.save_changes' }));
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(mockPatch.mock.calls).toEqual([[sessionPath, { json: { ttl: 1_814_400 } }]]);
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('saves only the demo setting and restores the preview link when re-enabled', async () => {
    renderPage({ fetcher: fetchConfig }, true);

    const toggle = await screen.findByRole<HTMLInputElement>('checkbox', {
      name: 'admin_console.oidc_configs.enable_demo_apps',
    });
    const save = screen.getByRole('button', { name: 'admin_console.general.save_changes' });
    const saveToggle = async (enabled: boolean) => {
      await waitFor(() => {
        expect(save.closest('[data-submit-action-bar-active]')).not.toBeNull();
      });
      fireEvent.click(save);
      await waitFor(() => {
        expect(mockPut).toHaveBeenLastCalledWith(demoAppsPath, { json: { enabled } });
      });
      await waitFor(() => {
        expect(save.closest('[data-submit-action-bar-active]')).toBeNull();
      });
      expect(toggle.checked).toBe(enabled);
    };

    expect(mockGet).toHaveBeenCalledWith(demoAppsPath, { throwHttpErrors: false });
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/demo-app');
    await saveToggle(false);

    const preview = await screen.findByRole<HTMLButtonElement>('button', { name: 'Preview' });
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(preview.disabled).toBe(true);
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Preview' }), { key: 'Enter' });
    await screen.findByText('admin_console.oidc_configs.demo_apps_disabled_tip');
    const settings = screen.getByRole('link', {
      name: 'admin_console.oidc_configs.demo_apps_settings',
    });
    expect(settings.getAttribute('href')).toBe('/tenant/tenant-settings/oidc-configs#demo-apps');
    fireEvent.keyDown(settings, { key: 'Escape', keyCode: 27 });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    fireEvent.click(toggle);
    await saveToggle(true);
    const restoredPreview = await screen.findByRole('link', { name: 'Preview' });
    expect(toast.success).toHaveBeenCalledTimes(2);
    expect(restoredPreview.getAttribute('href')).toBe('/demo-app');
    expect(mockPut).toHaveBeenCalledTimes(2);
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('keeps existing settings usable when Core does not support the switch', async () => {
    mockGet.mockResolvedValue({ status: 404 });
    renderPage({ fetcher: fetchConfig }, true);
    const ttlInput = await screen.findByRole('textbox');
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/demo-app');

    fireEvent.change(ttlInput, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.save_changes' }));
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(mockPatch.mock.calls).toEqual([[sessionPath, { json: { ttl: 172_800 } }]]);
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('refreshes cached settings without opening the save bar', async () => {
    mockGet.mockResolvedValue({ ok: true, json: async () => ({ enabled: false }) });
    const { ttlInput, toggle, demoToggle, save } = renderConfigs(1_209_600, fetchUpdatedConfig);
    expect(ttlInput.value).toBe('14');
    expect(toggle.checked).toBe(true);
    expect(demoToggle.checked).toBe(true);

    await waitFor(() => {
      expect(ttlInput.value).toBe('7');
      expect(toggle.checked).toBe(false);
      expect(demoToggle.checked).toBe(false);
    });
    expect(save.closest('[data-submit-action-bar-active]')).toBeNull();
  });

  it('defers both revalidated settings until the user discards their edits', async () => {
    const fetcher = jest.fn(fetchUpdatedConfig);
    const { ttlInput, toggle, save } = renderConfigs(1_209_600, fetcher);
    fireEvent.change(ttlInput, { target: { value: '21' } });

    await waitFor(() => {
      expect(fetcher).toHaveBeenCalledWith(sessionPath);
      expect(fetcher).toHaveBeenCalledWith(conformancePath);
    });
    expect(ttlInput.value).toBe('21');
    expect(toggle.checked).toBe(true);
    expect(save.closest('[data-submit-action-bar-active]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.discard' }));
    expect(ttlInput.value).toBe('7');
    expect(toggle.checked).toBe(false);
    expect(save.closest('[data-submit-action-bar-active]')).toBeNull();
  });

  it.each([sessionPath, conformancePath])(
    'retries a failed %s request before showing the form',
    async (failedPath) => {
      const failedRequest = jest
        .fn(fetchConfig)
        .mockRejectedValueOnce(new Error('Failed to fetch'));
      renderPage({
        shouldRetryOnError: false,
        fetcher: async (path: string) =>
          path === failedPath ? failedRequest(path) : fetchConfig(path),
      });

      expect(screen.queryByRole('checkbox')).toBeNull();
      await screen.findByText('Failed to fetch');
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByRole('checkbox')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.retry' }));

      const toggle = await screen.findByRole<HTMLInputElement>('checkbox', {
        name: 'admin_console.oidc_configs.updated_at_in_seconds',
      });
      expect(toggle.checked).toBe(true);
      expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('7');
      expect(screen.queryByText('Failed to fetch')).toBeNull();
    }
  );

  it('saves an explicit false without rewriting a sub-day session TTL', async () => {
    const { toggle, save } = renderConfigs(3600);
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    fireEvent.click(save);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(mockPatch.mock.calls).toEqual([
      [conformancePath, { json: { updatedAtInSeconds: false } }],
    ]);
    expect(toggle.checked).toBe(false);
  });

  it('blocks saving both settings when the edited TTL is out of range', async () => {
    const { toggle, ttlInput, save } = renderConfigs();
    fireEvent.change(ttlInput, { target: { value: '0' } });
    fireEvent.click(toggle);
    fireEvent.click(save);

    await screen.findByText('admin_console.errors.number_should_be_between_inclusive');
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('only saves the TTL if both switches were changed back', async () => {
    const { demoToggle, toggle, ttlInput, save } = renderConfigs();
    fireEvent.click(toggle);
    fireEvent.click(demoToggle);
    fireEvent.change(ttlInput, { target: { value: '7' } });
    fireEvent.click(toggle);
    fireEvent.click(demoToggle);
    fireEvent.click(save);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(mockPatch.mock.calls).toEqual([[sessionPath, { json: { ttl: 604_800 } }]]);
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('warns before leaving after a partial save and retries only conformance', async () => {
    // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- Supported by the required Node.js test runtime.
    const pending = Promise.withResolvers<never>();
    mockPatch
      .mockReturnValueOnce({ json: async () => ({ ttl: 172_800 }) })
      .mockReturnValueOnce({ json: async () => pending.promise });
    const { router, toggle, ttlInput, save } = renderConfigs();
    fireEvent.change(ttlInput, { target: { value: '2' } });
    fireEvent.click(toggle);
    fireEvent.click(save);

    await waitFor(() => {
      expect(mockPatch).toHaveBeenCalledTimes(2);
    });
    expect(toggle.disabled).toBe(true);
    expect(ttlInput.disabled).toBe(true);
    pending.reject(new TimeoutError({} as Request));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(toggle.disabled).toBe(false);
    });
    expect(toast.success).not.toHaveBeenCalled();

    await act(async () => router.navigate('/members'));
    expect(router.state.location.pathname).toBe('/');
    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.stay_on_page' }));
    expect(toggle.checked).toBe(false);
    fireEvent.click(save);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(mockPatch.mock.calls).toEqual([
      [sessionPath, { json: { ttl: 172_800 } }],
      [conformancePath, { json: { updatedAtInSeconds: false } }],
      [conformancePath, { json: { updatedAtInSeconds: false } }],
    ]);

    await act(async () => router.navigate('/members'));
    expect(router.state.location.pathname).toBe('/members');
  });

  it('saves all three settings together and discards subsequent edits to the saved values', async () => {
    const { demoToggle, toggle, ttlInput, save } = renderConfigs();
    fireEvent.change(ttlInput, { target: { value: '2' } });
    fireEvent.click(toggle);
    fireEvent.click(demoToggle);
    fireEvent.click(save);

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
    expect(mockPatch).toHaveBeenCalledWith(sessionPath, { json: { ttl: 172_800 } });
    expect(mockPatch).toHaveBeenCalledWith(conformancePath, {
      json: { updatedAtInSeconds: false },
    });
    expect(mockPut).toHaveBeenCalledWith(demoAppsPath, { json: { enabled: false } });

    fireEvent.click(toggle);
    fireEvent.click(demoToggle);
    fireEvent.change(ttlInput, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.discard' }));
    expect(toggle.checked).toBe(false);
    expect(demoToggle.checked).toBe(false);
    expect(ttlInput.value).toBe('2');
    expect(mockPatch).toHaveBeenCalledTimes(2);
    expect(mockPut).toHaveBeenCalledTimes(1);
  });
});
