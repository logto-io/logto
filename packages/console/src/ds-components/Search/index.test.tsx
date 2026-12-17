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
