import type { KeyboardEvent } from 'react';

import { onKeyDownHandler } from './a11y';

const createKeyboardEvent = ({
  key,
  isComposing = false,
  keyCode = 0,
}: {
  key: string;
  isComposing?: boolean;
  keyCode?: number;
}) => {
  const preventDefault = jest.fn();
  const event = {
    key,
    keyCode,
    nativeEvent: { isComposing },
    preventDefault,
  } as unknown as KeyboardEvent;

  return { event, preventDefault };
};

describe('onKeyDownHandler', () => {
  it('invokes function callback on Enter and Space when not composing', () => {
    const callback = jest.fn();
    const handler = onKeyDownHandler(callback);

    const enter = createKeyboardEvent({ key: 'Enter' });
    handler(enter.event);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(enter.preventDefault).toHaveBeenCalledTimes(1);

    const space = createKeyboardEvent({ key: ' ' });
    handler(space.event);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(space.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('invokes mapped callback when key matches and not composing', () => {
    const onEnter = jest.fn();
    const handler = onKeyDownHandler({ Enter: onEnter });

    const enter = createKeyboardEvent({ key: 'Enter' });
    handler(enter.event);
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(enter.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('ignores Enter and Space during IME composition (isComposing)', () => {
    const callback = jest.fn();
    const onEnter = jest.fn();

    const enterFunction = createKeyboardEvent({ key: 'Enter', isComposing: true });
    onKeyDownHandler(callback)(enterFunction.event);
    expect(callback).not.toHaveBeenCalled();
    expect(enterFunction.preventDefault).not.toHaveBeenCalled();

    const enterMap = createKeyboardEvent({ key: 'Enter', isComposing: true });
    onKeyDownHandler({ Enter: onEnter })(enterMap.event);
    expect(onEnter).not.toHaveBeenCalled();
    expect(enterMap.preventDefault).not.toHaveBeenCalled();
  });

  it('ignores keydown when keyCode is 229 (IME composition)', () => {
    const onEnter = jest.fn();
    const enter = createKeyboardEvent({ key: 'Enter', keyCode: 229 });

    onKeyDownHandler({ Enter: onEnter })(enter.event);
    expect(onEnter).not.toHaveBeenCalled();
    expect(enter.preventDefault).not.toHaveBeenCalled();
  });
});
