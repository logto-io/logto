export type KeyboardEventLike = {
  readonly key: string;
  readonly keyCode?: number;
  readonly isComposing?: boolean;
  readonly nativeEvent?: {
    readonly isComposing?: boolean;
  };
  preventDefault: () => void;
};

type CallbackHandler<Event> = ((event: Event) => void) | undefined;

type CallbackHandlerMap<Event> = Record<string, CallbackHandler<Event>>;

/**
 * Create a keyboard event handler for interactive elements that invokes a callback on `Enter`
 * and `Space` (when passed a function) or on matching `event.key` values (when passed a key map),
 * while ignoring keydown events fired during IME composition.
 */
export function onKeyDownHandler<Event extends KeyboardEventLike = KeyboardEventLike>(
  callback?: CallbackHandler<NoInfer<Event>> | CallbackHandlerMap<NoInfer<Event>>
): (event: Event) => void;
export function onKeyDownHandler<CallbackEvent>(
  callback?: CallbackHandler<CallbackEvent> | CallbackHandlerMap<CallbackEvent>
): <Event extends KeyboardEventLike & CallbackEvent>(event: Event) => void;
export function onKeyDownHandler<Event extends KeyboardEventLike = KeyboardEventLike>(
  callback?: CallbackHandler<Event> | CallbackHandlerMap<Event>
) {
  return (event: Event): void => {
    const { key } = event;

    // Ignore keys pressed while confirming an IME candidate (e.g. CJK input).
    // Check both `isComposing` (native DOM events) and `nativeEvent.isComposing` (React synthetic
    // events), plus `keyCode === 229` for browsers such as Safari where `compositionend` fires
    // before the confirming `keydown`.
    if (
      Boolean(event.isComposing) ||
      Boolean(event.nativeEvent?.isComposing) ||
      event.keyCode === 229
    ) {
      return;
    }

    if (typeof callback === 'function' && [' ', 'Enter'].includes(key)) {
      callback(event);
      event.preventDefault();
    }

    if (typeof callback === 'object') {
      const handler = callback[key];

      if (handler) {
        handler(event);
        event.preventDefault();
      }
    }
  };
}
