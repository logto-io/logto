import { describe, expect, it, vi } from 'vitest';

import { type KeyboardEventLike, onKeyDownHandler } from './index.js';

const createKeyboardEvent = ({
  key,
  isComposing,
  nativeIsComposing,
  keyCode = 0,
}: {
  key: string;
  isComposing?: boolean;
  nativeIsComposing?: boolean;
  keyCode?: number;
}) => {
  const preventDefault = vi.fn();
  const event: KeyboardEventLike = {
    key,
    keyCode,
    ...(isComposing === undefined ? {} : { isComposing }),
    ...(nativeIsComposing === undefined ? {} : { nativeEvent: { isComposing: nativeIsComposing } }),
    preventDefault,
  };

  return { event, preventDefault };
};

describe('onKeyDownHandler', () => {
  it('invokes function callback on Enter and Space when not composing', () => {
    const callback = vi.fn();
    const handler = onKeyDownHandler(callback);

    const enter = createKeyboardEvent({ key: 'Enter' });
    handler(enter.event);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(enter.preventDefault).toHaveBeenCalledTimes(1);

    const space = createKeyboardEvent({ key: ' ' });
    handler(space.event);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(space.preventDefault).toHaveBeenCalledTimes(1);

    const other = createKeyboardEvent({ key: 'Tab' });
    handler(other.event);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(other.preventDefault).not.toHaveBeenCalled();
  });

  it('invokes mapped callback when key matches and not composing', () => {
    const onEnter = vi.fn();
    const handler = onKeyDownHandler({ Enter: onEnter });

    const enter = createKeyboardEvent({ key: 'Enter' });
    handler(enter.event);
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(enter.preventDefault).toHaveBeenCalledTimes(1);

    const escape = createKeyboardEvent({ key: 'Escape' });
    handler(escape.event);
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(escape.preventDefault).not.toHaveBeenCalled();
  });

  it('ignores Enter and Space during React IME composition (nativeEvent.isComposing)', () => {
    const callback = vi.fn();
    const onEnter = vi.fn();

    const enterEvent = createKeyboardEvent({ key: 'Enter', nativeIsComposing: true });
    onKeyDownHandler(callback)(enterEvent.event);
    expect(callback).not.toHaveBeenCalled();
    expect(enterEvent.preventDefault).not.toHaveBeenCalled();

    const spaceEvent = createKeyboardEvent({ key: ' ', nativeIsComposing: true });
    onKeyDownHandler(callback)(spaceEvent.event);
    expect(callback).not.toHaveBeenCalled();
    expect(spaceEvent.preventDefault).not.toHaveBeenCalled();

    const enterMapEvent = createKeyboardEvent({ key: 'Enter', nativeIsComposing: true });
    onKeyDownHandler({ Enter: onEnter })(enterMapEvent.event);
    expect(onEnter).not.toHaveBeenCalled();
    expect(enterMapEvent.preventDefault).not.toHaveBeenCalled();
  });

  it('ignores keydown during native DOM IME composition (isComposing)', () => {
    const callback = vi.fn();
    const enterEvent = createKeyboardEvent({ key: 'Enter', isComposing: true });

    onKeyDownHandler(callback)(enterEvent.event);
    expect(callback).not.toHaveBeenCalled();
    expect(enterEvent.preventDefault).not.toHaveBeenCalled();
  });

  it('ignores keydown when keyCode is 229 (IME composition fallback)', () => {
    const callback = vi.fn();
    const onEnter = vi.fn();

    const spaceEvent = createKeyboardEvent({ key: ' ', keyCode: 229 });
    onKeyDownHandler(callback)(spaceEvent.event);
    expect(callback).not.toHaveBeenCalled();
    expect(spaceEvent.preventDefault).not.toHaveBeenCalled();

    const enterMapEvent = createKeyboardEvent({ key: 'Enter', keyCode: 229 });
    onKeyDownHandler({ Enter: onEnter })(enterMapEvent.event);
    expect(onEnter).not.toHaveBeenCalled();
    expect(enterMapEvent.preventDefault).not.toHaveBeenCalled();
  });
});
