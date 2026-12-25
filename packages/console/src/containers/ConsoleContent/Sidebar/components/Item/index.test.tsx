import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import Item from '.';

jest.mock('@/consts/env', () => ({ isCloud: false }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));

const renderItem = (pathname = '/') => {
  const preload = jest.fn();
  const { unmount } = render(
    <MemoryRouter initialEntries={['/console' + pathname]}>
      <Item path="users" titleKey="users" preload={preload} />
    </MemoryRouter>
  );

  return { link: screen.getByRole('link'), preload, unmount };
};

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

it('preloads after sustained hover and cancels when the pointer moves away', () => {
  const { link, preload } = renderItem();
  fireEvent.pointerEnter(link);
  jest.advanceTimersByTime(99);
  expect(preload).not.toHaveBeenCalled();

  fireEvent.pointerLeave(link);
  jest.advanceTimersByTime(100);
  expect(preload).not.toHaveBeenCalled();

  fireEvent.pointerEnter(link);
  jest.advanceTimersByTime(100);
  expect(preload).toHaveBeenCalledTimes(1);
});

it('cancels hover when the pointer leaves a mouse-focused link', () => {
  const { link, preload } = renderItem();
  jest.spyOn(link, 'matches').mockReturnValue(false);

  fireEvent.pointerEnter(link);
  act(() => {
    link.focus();
  });
  fireEvent.pointerLeave(link);
  jest.advanceTimersByTime(100);
  expect(preload).not.toHaveBeenCalled();
});

it('cancels brief keyboard focus and shares a timer with hover', () => {
  const { link, preload } = renderItem();
  act(() => {
    link.focus();
  });
  act(() => {
    link.blur();
  });
  jest.advanceTimersByTime(100);
  expect(preload).not.toHaveBeenCalled();

  act(() => {
    link.focus();
  });
  jest.advanceTimersByTime(50);
  fireEvent.pointerEnter(link);
  fireEvent.pointerLeave(link);
  jest.advanceTimersByTime(50);
  expect(preload).toHaveBeenCalledTimes(1);
});

it('clears pending preloads when the item unmounts', () => {
  const { link, preload, unmount } = renderItem();
  act(() => {
    link.focus();
  });
  unmount();
  jest.advanceTimersByTime(100);
  expect(preload).not.toHaveBeenCalled();
});

it('skips the current page but still preloads the list from a detail page', () => {
  const list = renderItem('/users');
  act(() => {
    list.link.focus();
  });
  jest.advanceTimersByTime(100);
  expect(list.preload).not.toHaveBeenCalled();
  list.unmount();

  const details = renderItem('/users/123');
  act(() => {
    details.link.focus();
  });
  jest.advanceTimersByTime(100);
  expect(details.preload).toHaveBeenCalledTimes(1);
});
