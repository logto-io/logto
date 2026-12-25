import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import TextLink from '.';

jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getTo: (to: string) => to }),
}));

describe('TextLink', () => {
  it.each(['Enter', ' '])('triggers an action link with the keyboard (%p)', (key) => {
    const onClick = jest.fn();
    render(<TextLink onClick={onClick}>foo</TextLink>);
    const link = screen.getByRole('button', { name: 'foo' });
    expect(link.tabIndex).toBe(0);
    fireEvent.keyDown(link, { key });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('lets caller props override the action link defaults', () => {
    const onClick = jest.fn();
    const onKeyDown = jest.fn();
    render(
      <TextLink role="menuitem" tabIndex={-1} onClick={onClick} onKeyDown={onKeyDown}>
        foo
      </TextLink>
    );
    const link = screen.getByRole('menuitem', { name: 'foo' });
    expect(link.tabIndex).toBe(-1);
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it.each([{ href: '/foo' }, { to: '/foo' }])(
    'keeps the native behavior of a link with a destination (%p)',
    (destination) => {
      const onClick = jest.fn();
      render(
        <MemoryRouter>
          <TextLink {...destination} onClick={onClick}>
            foo
          </TextLink>
        </MemoryRouter>
      );
      const link = screen.getByRole('link', { name: 'foo' });
      expect(link.hasAttribute('tabindex')).toBe(false);
      fireEvent.keyDown(link, { key: 'Enter' });
      expect(onClick).not.toHaveBeenCalled();
    }
  );
});
