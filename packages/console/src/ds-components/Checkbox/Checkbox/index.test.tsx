import { render, screen } from '@testing-library/react';

import Checkbox from '.';

jest.mock('@/scss/modal.module.scss', () => ({}));

describe('<Checkbox />', () => {
  it('exposes false when unchecked or checked is omitted', () => {
    const { rerender } = render(<Checkbox onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('false');

    rerender(<Checkbox checked={false} onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('false');
  });

  it('exposes true when checked', () => {
    render(<Checkbox checked onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');
  });

  it('exposes mixed when indeterminate and restores checked state when cleared', () => {
    const { rerender } = render(<Checkbox indeterminate checked={false} onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('mixed');

    rerender(<Checkbox indeterminate checked onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('mixed');

    rerender(<Checkbox checked indeterminate={false} onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('true');

    rerender(<Checkbox checked={false} indeterminate={false} onChange={jest.fn()} />);

    expect(screen.getByRole('checkbox').getAttribute('aria-checked')).toBe('false');
  });
});
