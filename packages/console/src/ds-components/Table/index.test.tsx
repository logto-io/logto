import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

import type { Props as PaginationProps } from '../Pagination';

import Table from '.';
import type { Column } from './types';

jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getTo: (path: string) => path }),
}));

jest.mock('@/hooks/use-theme', () => ({
  __esModule: true,
  default: () => 'light',
}));

jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));

const data = [
  { id: 'environment', label: 'Environment', value: 'Non-production' },
  { id: 'plan', label: 'Plan', value: 'Self-hosted Pro' },
];

const columns: Array<Column<(typeof data)[number]>> = [
  { title: null, dataIndex: 'value', render: ({ value }) => value },
  {
    title: null,
    dataIndex: 'label',
    className: 'label',
    colSpan: 2,
    render: ({ label }) => label,
  },
];

describe('<Table />', () => {
  it('keeps body cells as data cells when no column opts into row headers', () => {
    render(<Table rowGroups={[{ key: 'details', data }]} rowIndexKey="id" columns={columns} />);

    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
    expect(screen.getAllByRole('cell').map(({ tagName }) => tagName)).toEqual([
      'TD',
      'TD',
      'TD',
      'TD',
    ]);
    expect(screen.getByRole('cell', { name: 'Environment' }).getAttribute('scope')).toBeNull();
  });

  it('renders only the opted-in column as row headers, preserving cell props', () => {
    render(
      <Table
        rowGroups={[{ key: 'details', data }]}
        rowIndexKey="id"
        columns={columns.map((column) => ({
          ...column,
          isRowHeader: column.dataIndex === 'label',
        }))}
      />
    );

    expect(screen.queryAllByRole('columnheader')).toHaveLength(0);
    expect(screen.getAllByRole('rowheader').map(({ textContent }) => textContent)).toEqual([
      'Environment',
      'Plan',
    ]);

    const header = screen.getByRole('rowheader', { name: 'Environment' });
    expect(header.tagName).toBe('TH');
    expect(header.getAttribute('scope')).toBe('row');
    expect(header.getAttribute('colspan')).toBe('2');
    expect(header.className).toBe('label');

    const row = screen.getByRole('row', { name: 'Non-production Environment' });
    const value = within(row).getByRole('cell', { name: 'Non-production' });
    expect(value.tagName).toBe('TD');
    expect(value.getAttribute('scope')).toBeNull();
  });

  it('renders structured toolbar start and end slots above the header table', () => {
    const { container } = render(
      <Table
        rowGroups={[{ key: 'details', data }]}
        rowIndexKey="id"
        columns={[
          { title: 'Label', dataIndex: 'label', render: ({ label }) => label },
          { title: 'Value', dataIndex: 'value', render: ({ value }) => value },
        ]}
        toolbar={{
          start: <input placeholder="Search items" />,
          end: <button type="button">Create item</button>,
        }}
      />
    );

    expect(screen.getByPlaceholderText('Search items')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create item' })).toBeTruthy();
    expect(container.querySelector('table.headerTable')?.className).toContain(
      'hideTopBorderRadius'
    );
  });

  it('omits the toolbar shell when both toolbar slots are empty', () => {
    const { container } = render(
      <Table
        rowGroups={[{ key: 'details', data }]}
        rowIndexKey="id"
        columns={[{ title: 'Label', dataIndex: 'label', render: ({ label }) => label }]}
        toolbar={{ end: false }}
      />
    );

    expect(container.querySelector('table.headerTable')?.className).not.toContain(
      'hideTopBorderRadius'
    );
  });

  it('still supports the deprecated filter prop', () => {
    const { container } = render(
      <Table
        rowGroups={[{ key: 'details', data }]}
        rowIndexKey="id"
        columns={[{ title: 'Label', dataIndex: 'label', render: ({ label }) => label }]}
        filter={<div>Legacy filter</div>}
      />
    );

    expect(screen.getByText('Legacy filter')).toBeTruthy();
    expect(container.querySelector('table.headerTable')?.className).toContain(
      'hideTopBorderRadius'
    );
  });

  describe('page correction', () => {
    const renderPage = (
      rows: typeof data | undefined,
      pagination: Partial<PaginationProps> & { page: number },
      props: { isLoading?: boolean; errorMessage?: string } = {}
    ) => {
      const onChange = jest.fn();

      render(
        <Table
          rowGroups={[{ key: 'details', data: rows }]}
          rowIndexKey="id"
          columns={columns}
          pagination={{ pageSize: 20, onChange, ...pagination }}
          {...props}
        />
      );

      return onChange;
    };

    it('goes to the last page when the current page no longer exists', () => {
      const onChange = renderPage([], { page: 4, totalCount: 40 });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(2, { replace: true });
    });

    it.each([
      ['the page has rows', data, { page: 2, totalCount: 22 }, {}],
      ['the list is empty', [], { page: 2, totalCount: 0 }, {}],
      ['the data is loading', undefined, { page: 2, totalCount: 20 }, { isLoading: true }],
      ['the request failed', undefined, { page: 2, totalCount: 20 }, { errorMessage: 'Oops' }],
      ['the total is capped', [], { page: 2, totalCount: 20, isTotalCountCapped: true }, {}],
    ])('stays on the page when %s', (_, rows, pagination, props) => {
      expect(renderPage(rows, pagination, props)).not.toHaveBeenCalled();
    });
  });
});
