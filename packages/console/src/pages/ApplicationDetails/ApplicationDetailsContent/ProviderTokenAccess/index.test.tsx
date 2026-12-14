import resources from '@logto/phrases';
import { ConnectorType } from '@logto/schemas';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18next from 'i18next';
import { type ReactNode } from 'react';
import ReactModal from 'react-modal';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';

import ProviderTokenAccess from '.';

const mockPut = jest.fn();
const mockDelete = jest.fn();
const mockCanWrite = jest.fn(() => true);

jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ put: mockPut, delete: mockDelete }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isWriteAccessConfirmed: mockCanWrite() } }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getTo: (to: string) => to }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));

const app = { id: 'worker', name: 'Build worker' };
const grantsPath = 'api/applications/worker/provider-token-grants';
const github = {
  id: 'github-web',
  name: { en: 'GitHub' },
  type: ConnectorType.Social,
  isTokenStorageSupported: true,
  enableTokenStorage: false,
  logo: 'github.svg',
  logoDark: null,
};
const unsupported = { ...github, id: 'legacy', isTokenStorageSupported: false };
const connectors = [
  github,
  unsupported,
  { ...github, id: 'github-native', enableTokenStorage: true },
  { ...github, id: 'email', type: ConnectorType.Email },
];

const renderPage = (getGrants = jest.fn().mockResolvedValue([]), data = connectors) => {
  const { container } = render(
    <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
      <SWRConfig
        value={{
          provider: () => new Map(),
          shouldRetryOnError: false,
          fetcher: async (path: string) => {
            if (path === 'api/connectors') {
              return data;
            }
            if (path === grantsPath) {
              return getGrants();
            }
            throw new Error(`Unexpected read: ${path}`);
          },
        }}
      >
        <ProviderTokenAccess application={app} />
      </SWRConfig>
    </MemoryRouter>
  );
  ReactModal.setAppElement(container);
};

const checkbox = async (id: string, name = 'GitHub') =>
  screen.findByRole<HTMLInputElement>('checkbox', {
    name: `Provider token access, ${name ? `${name} (${id})` : id}`,
  });

const clickInDialog = (name: string) => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
};

describe('provider token access', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    jest.resetAllMocks();
    mockCanWrite.mockReturnValue(true);
  });

  it('explains Secret Vault access and links to the backend setup guide', async () => {
    renderPage();
    await checkbox('github-web');
    expect(screen.getByText(/Secret Vault/).textContent).toContain('sign out of Logto');
    const guide = screen.getByRole('link', { name: 'Set up provider token access' });
    expect(guide.getAttribute('href')).toBe(
      'https://docs.logto.io/secret-vault/retrieve-provider-tokens-from-backend'
    );
    expect(guide.getAttribute('target')).toBe('_blank');
  });

  it('confirms and updates only the selected connector, even when two share a name', async () => {
    const getGrants = jest.fn().mockResolvedValue([]);
    renderPage(getGrants);
    const web = await checkbox('github-web');
    const native = await checkbox('github-native');
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(
      within(screen.getByRole('row', { name: /github-web/ })).getByText('Disabled')
    ).toBeDefined();

    fireEvent.click(web);
    clickInDialog('Cancel');
    expect(mockPut).not.toHaveBeenCalled();

    fireEvent.click(web);
    expect(screen.getByRole('dialog').textContent).toContain('Build worker');
    expect(screen.getByRole('dialog').textContent).toContain('GitHub (github-web)');
    getGrants.mockResolvedValue([{ connectorId: github.id }]);
    clickInDialog('Confirm');
    await waitFor(() => {
      expect(web.checked).toBe(true);
    });
    expect(mockPut).toHaveBeenCalledWith(`${grantsPath}/github-web`);
    expect(native.checked).toBe(false);

    fireEvent.click(web);
    getGrants.mockResolvedValue([]);
    clickInDialog('Confirm');
    await waitFor(() => {
      expect(web.checked).toBe(false);
    });
    expect(mockDelete).toHaveBeenCalledWith(`${grantsPath}/github-web`);
  });

  it('keeps existing grants visible and revocable after connector support changes', async () => {
    const getGrants = jest.fn().mockResolvedValue([{ connectorId: 'legacy' }]);
    renderPage(getGrants);
    const legacy = await checkbox('legacy');
    expect(legacy.checked).toBe(true);
    fireEvent.click(legacy);
    getGrants.mockResolvedValue([]);
    clickInDialog('Confirm');
    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: /legacy/ })).toBeNull();
    });
    expect(mockDelete).toHaveBeenCalledWith(`${grantsPath}/legacy`);
  });

  it('identifies grants by ID when their connector is unavailable', async () => {
    const getGrants = jest.fn().mockResolvedValue([{ connectorId: 'missing' }]);
    renderPage(getGrants);
    const toggle = await checkbox('missing', '');
    expect(
      within(screen.getByRole('row', { name: /missing/ })).getByText('Unavailable')
    ).toBeDefined();
    fireEvent.click(toggle);
    expect(screen.getByRole('dialog').textContent).toContain('through connector missing?');
    getGrants.mockResolvedValue([]);
    clickInDialog('Confirm');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(mockDelete).toHaveBeenCalledWith(`${grantsPath}/missing`);
    expect(screen.queryByRole('checkbox', { name: /missing/ })).toBeNull();
  });

  it('displays grants without enabling edits until write access is confirmed', async () => {
    mockCanWrite.mockReturnValue(false);
    renderPage(jest.fn().mockResolvedValue([{ connectorId: github.id }]));
    const web = await checkbox('github-web');
    expect(web.checked).toBe(true);
    expect(web.disabled).toBe(true);
    const native = await checkbox('github-native');
    expect(native.disabled).toBe(true);
  });

  it('shows a retryable read error instead of treating unknown grants as empty', async () => {
    const getGrants = jest
      .fn()
      .mockRejectedValueOnce(new Error('Could not load grants'))
      .mockResolvedValue([]);
    renderPage(getGrants);
    await screen.findByText('Could not load grants');
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    const web = await checkbox('github-web');
    expect(web.checked).toBe(false);
  });

  it('shows the empty state when there are no eligible connectors or grants', async () => {
    renderPage(undefined, [unsupported]);
    await screen.findByText(
      resources.en.translation.admin_console.application_details.provider_token_access.empty
    );
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it.each([
    { action: 'grant', write: mockPut, granted: true },
    { action: 'revoke', write: mockDelete, granted: false },
  ])('shows the saved state when the $action response is lost', async ({ write, granted }) => {
    const grants = [{ connectorId: github.id }];
    const getGrants = jest
      .fn()
      .mockResolvedValueOnce(granted ? [] : grants)
      .mockResolvedValue(granted ? grants : []);
    write.mockRejectedValueOnce(new Error('Response lost'));
    renderPage(getGrants);

    fireEvent.click(await checkbox(github.id));
    clickInDialog('Confirm');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    const updatedToggle = await checkbox(github.id);
    expect(updatedToggle.checked).toBe(granted);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('hides stale switches when the write and the follow-up read both fail', async () => {
    mockPut.mockRejectedValueOnce(new Error('Response lost'));
    const getGrants = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('Could not verify grants'))
      .mockResolvedValue([{ connectorId: github.id }]);
    renderPage(getGrants);

    fireEvent.click(await checkbox(github.id));
    clickInDialog('Confirm');

    await screen.findByText('Could not verify grants');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    const updatedToggle = await checkbox(github.id);
    expect(updatedToggle.checked).toBe(true);
    expect(mockPut).toHaveBeenCalledTimes(1);
  });

  it('keeps the original state and lets the admin retry a failed write', async () => {
    mockPut.mockRejectedValueOnce(new Error('offline'));
    const getGrants = jest.fn().mockResolvedValue([]);
    renderPage(getGrants);
    const web = await checkbox('github-web');
    fireEvent.click(web);
    clickInDialog('Confirm');
    await waitFor(() => {
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Confirm' }).disabled).toBe(
        false
      );
    });
    expect(getGrants).toHaveBeenCalledTimes(2);
    expect(mockPut).toHaveBeenCalledTimes(1);
    getGrants.mockResolvedValue([{ connectorId: github.id }]);
    clickInDialog('Confirm');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    const updatedToggle = await checkbox(github.id);
    expect(updatedToggle.checked).toBe(true);
  });
});
