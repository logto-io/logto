import resources from '@logto/phrases';
import { fireEvent, render, screen, within } from '@testing-library/react';
import i18next from 'i18next';

import ProductUpdatesPopover from '.';
import { formatFullPublishedDate, formatPublishedDate } from './utils';

const items = Array.from({ length: 7 }, (_, index) => ({
  id: `update-${index}`,
  title: `Title ${index}`,
  summary: `Summary ${index}`,
  // The first two entries belong to the same local day, even at midnight.
  publishedDate: new Date(2026, 10, 20, 0, 1 - index).toISOString(),
  url: `https://logto.io/updates/update-${index}`,
}));

describe('ProductUpdatesPopover', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  it('groups all updates by local date and numbers clicks across groups', () => {
    const onOpen = jest.fn();
    const onOpenAll = jest.fn();
    const onDismiss = jest.fn();
    render(
      <ProductUpdatesPopover
        unreadItems={items}
        allUpdatesUrl="https://logto.io/updates"
        onOpen={onOpen}
        onOpenAll={onOpenAll}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByLabelText('Unread updates').textContent).toBe('7');
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
    const groups = screen.getAllByRole('list');
    expect(groups.map((group) => within(group).getAllByRole('link').length)).toEqual([2, 5]);
    expect(
      screen
        .getAllByRole('listitem')
        .map((item) => within(item).getByRole('link').getAttribute('href'))
    ).toEqual(items.map(({ url }) => url));
    fireEvent.click(screen.getByText('Summary 6'));
    expect(onOpen).toHaveBeenCalledWith('update-6', 7);
    fireEvent.click(screen.getByRole('link', { name: 'All updates' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpenAll).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('allows keyboard dismissal from a focused entry', () => {
    const onDismiss = jest.fn();
    render(
      <ProductUpdatesPopover
        unreadItems={items}
        onOpen={jest.fn()}
        onOpenAll={jest.fn()}
        onDismiss={onDismiss}
      />
    );

    const entry = screen.getByRole('link', { name: /Title 5/ });
    entry.focus();
    fireEvent.keyDown(entry, { key: 'ArrowDown' });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.keyDown(entry, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('labels today, includes the year for older dates and ignores invalid dates', () => {
    const now = new Date(2026, 10, 20, 12);
    expect(formatPublishedDate(now.toISOString(), 'en', 'Today', now)).toBe('Today');
    const earlier = new Date(2026, 10, 18).toISOString();
    expect(formatPublishedDate(earlier, 'en', 'Today', now)).toBe('November 18');
    expect(formatPublishedDate('2025-12-28', 'en', 'Today', now)).toContain('2025');
    expect(formatPublishedDate('not-a-date', 'en', 'Today', now)).toBe('');
    expect(formatFullPublishedDate(earlier, 'en')).toContain('2026');
    expect(formatFullPublishedDate('not-a-date', 'en')).toBe('');
  });
});
