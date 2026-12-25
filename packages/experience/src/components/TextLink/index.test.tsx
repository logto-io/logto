import { fireEvent, render } from '@testing-library/react';

import TextLink from '.';

describe('TextLink', () => {
  it('render with children', () => {
    const { queryByText } = render(<TextLink href="#">foo</TextLink>);
    expect(queryByText('foo')).not.toBeNull();
  });

  it('render with i18nKey', () => {
    const { queryByText } = render(<TextLink href="#" text="description.terms_of_use" />);
    expect(queryByText('description.terms_of_use')).not.toBeNull();
  });

  it.each(['Enter', ' '])('triggers an action link with the keyboard (%p)', (key) => {
    const onClick = jest.fn();
    const { getByRole } = render(<TextLink onClick={onClick}>foo</TextLink>);
    const link = getByRole('button', { name: 'foo' });
    expect(link.tabIndex).toBe(0);
    fireEvent.keyDown(link, { key });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps the native behavior of a link with a destination', () => {
    const onClick = jest.fn();
    const { getByRole } = render(
      <TextLink href="#" onClick={onClick}>
        foo
      </TextLink>
    );
    fireEvent.keyDown(getByRole('link', { name: 'foo' }), { key: 'Enter' });
    expect(onClick).not.toHaveBeenCalled();
  });
});
