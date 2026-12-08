import RequestError from '#src/errors/RequestError/index.js';
import { parseTimestampParam } from '#src/utils/time-window.js';

const getThrownError = (callback: () => unknown) => {
  try {
    callback();
  } catch (error) {
    return error;
  }
};

describe('parseTimestampParam', () => {
  it('returns undefined when the parameter is absent', () => {
    expect(parseTimestampParam(undefined, 'start_time')).toBeUndefined();
  });

  it('parses unix milliseconds', () => {
    expect(parseTimestampParam('0', 'start_time')).toBe(0);
    expect(parseTimestampParam('1700000000000', 'start_time')).toBe(1_700_000_000_000);
  });

  it.each([
    ['empty', ''],
    ['whitespace', '   '],
    ['not a number', 'oops'],
    ['fractional', '1.5'],
    ['unsafe integer', '9007199254740992'],
    ['infinite', 'Infinity'],
  ])('rejects a %s value', (_name, value) => {
    const error = getThrownError(() => parseTimestampParam(value, 'start_time'));

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ code: 'guard.invalid_input' });
  });
});
