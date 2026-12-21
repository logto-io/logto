import resources from '@logto/phrases';
import { useLogto } from '@logto/react';
import { consoleUserPreferenceKey, Theme, type JsonObject } from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { usePostHog } from 'posthog-js/react';

import useCurrentUser from '@/hooks/use-current-user';
import { type ProductUpdateItem } from '@/hooks/use-product-updates';
import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import ProductUpdatesContainer from './ProductUpdatesContainer';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@logto/react', () => ({ useLogto: jest.fn() }));
jest.mock('@/hooks/use-current-user', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('posthog-js/react', () => ({ usePostHog: jest.fn() }));

const nowIso = '2026-11-23T12:00:00.000Z';
const nowMs = Date.parse(nowIso);

const makeItem = (id: string, publishedDate: string): ProductUpdateItem => ({
  id,
  title: `Title ${id}`,
  summary: `Summary ${id}`,
  publishedDate,
  url: `https://logto.io/updates/${id}`,
});

describe('ProductUpdatesContainer', () => {
  const originalFetch = global.fetch;
  const mockFetch = jest.fn();
  const mockUpdateCustomData = jest.fn();
  const mockCapture = jest.fn();

  const mockUser = ({
    id = 'user-1',
    createdAt = Date.parse('2026-11-01T00:00:00.000Z'),
    customData = {},
    isLoaded = true,
    isAuthenticated = true,
  }: {
    id?: string;
    createdAt?: number;
    customData?: JsonObject;
    isLoaded?: boolean;
    isAuthenticated?: boolean;
  } = {}) => {
    const logtoValue = { isAuthenticated };
    jest.mocked(useLogto).mockReturnValue(logtoValue as ReturnType<typeof useLogto>);

    const userValue = { id, createdAt, customData };
    jest.mocked(useCurrentUser).mockReturnValue({
      user: isLoaded ? (userValue as ReturnType<typeof useCurrentUser>['user']) : undefined,
      isLoading: !isLoaded,
      isLoaded,
      error: undefined,
      reload: jest.fn(),
      customData,
      updateCustomData: mockUpdateCustomData,
    });
  };

  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(nowMs);
    jest.clearAllMocks();
    localStorage.clear();
    resetMockEnv();
    mockUpdateCustomData.mockResolvedValue(undefined);
    jest.mocked(usePostHog).mockReturnValue({
      capture: mockCapture,
    } as unknown as ReturnType<typeof usePostHog>);
    // eslint-disable-next-line @silverhand/fp/no-mutation -- replace global fetch for integration test
    global.fetch = mockFetch as unknown as typeof fetch;
    mockUser();
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- restore global fetch after integration test
    global.fetch = originalFetch;
  });

  it('is a complete no-op in OSS builds (isCloud = false)', () => {
    mockEnv({ isCloud: false });

    const { container } = render(<ProductUpdatesContainer />);

    expect(container.firstChild).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockCapture).not.toHaveBeenCalled();
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
  });

  it('reports one impression, keeps opened rows in place, and marks the rest read in one batch', async () => {
    mockEnv({
      isCloud: true,
      productUpdatesBaseUrl: 'https://logto.io',
    });

    const existingPreferences = {
      language: 'en',
      appearanceMode: Theme.Dark,
    };
    mockUser({
      customData: { [consoleUserPreferenceKey]: existingPreferences },
    });

    const item1 = makeItem('update-1', '2026-11-12T00:00:00.000Z');
    const item2 = makeItem('update-2', '2026-11-16T00:00:00.000Z');
    const item3 = makeItem('update-3', '2026-11-19T00:00:00.000Z');
    const item4 = makeItem('update-4', '2026-11-22T09:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item1, item4, item2, item3] });

    const { rerender } = render(<ProductUpdatesContainer />);

    expect(await screen.findByText(item4.title)).not.toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://logto.io/updates.json');
    expect((mockFetch.mock.calls[0]?.[1] as RequestInit | undefined)?.signal).toBeInstanceOf(
      AbortSignal
    );
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_popover_shown', {
      unread_count: 4,
      update_ids: [item4.id, item3.id, item2.id, item1.id],
      language: 'en',
    });

    rerender(<ProductUpdatesContainer />);
    fireEvent.scroll(screen.getByRole('region', { name: 'Product updates' }));
    expect(mockCapture).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText(item3.title));
    expect(screen.getByLabelText('Unread updates').textContent).toBe('3');
    expect(mockCapture).toHaveBeenNthCalledWith(2, 'console:update_card_clicked', {
      update_id: item3.id,
      position: 2,
      language: 'en',
    });

    const write = jest.spyOn(Storage.prototype, 'setItem');
    fireEvent.click(screen.getByText(item3.title));
    expect(write).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenNthCalledWith(3, 'console:update_card_clicked', {
      update_id: item3.id,
      position: 2,
      language: 'en',
    });
    fireEvent.click(screen.getByText(item1.title));
    expect(screen.getByLabelText('Unread updates').textContent).toBe('2');
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenNthCalledWith(4, 'console:update_card_clicked', {
      update_id: item1.id,
      position: 4,
      language: 'en',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read and close' }));

    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();
    });
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    expect(mockUpdateCustomData).toHaveBeenCalledWith({
      [consoleUserPreferenceKey]: {
        ...existingPreferences,
        lastReadUpdateAt: item4.publishedDate,
      },
    });
    expect(mockCapture).toHaveBeenCalledTimes(5);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_popover_dismissed', {
      count: 2,
      update_ids: [item4.id, item2.id],
      language: 'en',
    });
  });

  it('tracks All updates without changing unread items until the popover is dismissed', async () => {
    mockEnv({ isCloud: true, productUpdatesBaseUrl: 'https://logto.io' });
    const newest = makeItem('newest', '2026-11-22T09:00:00.000Z');
    const middle = makeItem('middle', '2026-11-18T09:00:00.000Z');
    const oldest = makeItem('oldest', '2026-11-12T09:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [oldest, middle, newest] });

    render(<ProductUpdatesContainer />);
    fireEvent.click(await screen.findByText(newest.title));
    expect(screen.getByLabelText('Unread updates').textContent).toBe('2');

    const write = jest.spyOn(Storage.prototype, 'setItem');
    const link = screen.getByRole('link', { name: 'All updates' });
    expect(link.getAttribute('href')).toBe('https://logto.io/updates');
    expect(fireEvent.click(link)).toBe(true);
    expect(write).not.toHaveBeenCalled();
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Unread updates').textContent).toBe('2');
    expect(mockCapture).toHaveBeenCalledTimes(3);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_all_clicked', {
      count: 2,
      update_ids: [middle.id, oldest.id],
      language: 'en',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read and close' }));
    expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdateCustomData.mock.calls[0]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: newest.publishedDate },
    });
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_popover_dismissed', {
      count: 2,
      update_ids: [middle.id, oldest.id],
      language: 'en',
    });
  });

  it('localizes both links and closes after the final read without reporting a dismissal', async () => {
    mockEnv({
      isCloud: true,
      productUpdatesBaseUrl: 'https://logto.io',
    });
    mockUser({
      customData: {
        [consoleUserPreferenceKey]: { language: 'zh-CN', appearanceMode: Theme.Light },
      },
    });

    const item = makeItem('zh-update', '2026-11-22T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item] });

    render(<ProductUpdatesContainer />);

    expect(await screen.findByText(item.title)).not.toBeNull();
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://logto.io/zh-CN/updates.json');
    expect((mockFetch.mock.calls[0]?.[1] as RequestInit | undefined)?.signal).toBeInstanceOf(
      AbortSignal
    );
    const allUpdates = screen.getByRole('link', { name: 'All updates' });
    expect(allUpdates.getAttribute('href')).toBe('https://logto.io/zh-CN/updates');
    expect(allUpdates.getAttribute('target')).toBe('_blank');
    const detail = screen.getByRole('link', { name: /Title zh-update/ });
    expect(detail.getAttribute('href')).toBe('https://logto.io/zh-CN/updates/zh-update');
    expect(detail.getAttribute('target')).toBe('_blank');
    expect(detail.getAttribute('rel')).toBe('noopener noreferrer');
    expect(mockCapture).toHaveBeenCalledWith('console:update_popover_shown', {
      unread_count: 1,
      update_ids: [item.id],
      language: 'zh-CN',
    });
    fireEvent.click(detail);
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();
    });
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenCalledTimes(2);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_card_clicked', {
      update_id: item.id,
      position: 1,
      language: 'zh-CN',
    });
  });

  it('isolates reads per user and reports a new impression only when visible', async () => {
    mockEnv({
      isCloud: true,
      productUpdatesBaseUrl: 'https://logto.io',
    });

    const item1 = makeItem('shared-update-1', '2026-11-20T00:00:00.000Z');
    const item2 = makeItem('shared-update-2', '2026-11-22T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item1, item2] });

    mockUser({ id: 'user-1' });
    const { rerender } = render(<ProductUpdatesContainer isHidden />);
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
    expect(mockCapture).not.toHaveBeenCalled();
    rerender(<ProductUpdatesContainer />);
    fireEvent.click(await screen.findByText(item2.title));

    mockUser({ id: 'user-2' });
    rerender(<ProductUpdatesContainer />);
    expect(screen.getByLabelText('Unread updates').textContent).toBe('2');
    expect(mockCapture).toHaveBeenNthCalledWith(3, 'console:update_popover_shown', {
      unread_count: 2,
      update_ids: [item2.id, item1.id],
      language: 'en',
    });

    mockUser({ id: 'user-1' });
    rerender(<ProductUpdatesContainer />);
    expect(screen.queryByText(item2.title)).toBeNull();
    expect(mockCapture).toHaveBeenCalledTimes(4);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_popover_shown', {
      unread_count: 1,
      update_ids: [item1.id],
      language: 'en',
    });
  });
});
