import { fireEvent, render, screen } from '@testing-library/react';

import Search from '.';

jest.mock('@/hooks/use-tenant-pathname', () => jest.fn());

describe('Search', () => {
  beforeEach(() => {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('submits a cleared keyword with Enter just like the Search button', () => {
    const onSearch = jest.fn();
    render(<Search defaultValue="00000" onSearch={onSearch} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyPress(input, { key: 'Enter', charCode: 13 });
    fireEvent.click(screen.getByRole('button', { name: /general.search/ }));
    expect(onSearch.mock.calls).toEqual([[''], ['']]);
  });

  it('syncs submitted keywords without replacing the input and restores focus on clear', () => {
    const onSearch = jest.fn();
    const onClearSearch = jest.fn();
    const { rerender } = render(<Search onSearch={onSearch} />);
    const input = screen.getByRole('textbox');
    input.focus();
    fireEvent.change(input, { target: { value: '  client  ' } });
    fireEvent.keyPress(input, { key: 'Enter', charCode: 13 });
    expect(onSearch).toHaveBeenCalledWith('  client  ');

    rerender(<Search isClearable defaultValue="client" onClearSearch={onClearSearch} />);
    expect(screen.getByDisplayValue('client')).toBe(input);
    expect(document.activeElement).toBe(input);

    const clear = screen.getByRole('button', { name: /clear_result/ });
    clear.focus();
    fireEvent.click(clear);
    expect(onClearSearch).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue('')).toBe(input);
    expect(document.activeElement).toBe(input);
  });
});
