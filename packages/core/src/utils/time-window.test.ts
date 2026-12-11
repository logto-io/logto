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

  it.each([
    ['empty', ''],
    ['whitespace', '   '],
  ])('treats a %s value as not supplied', (_name, value) => {
    expect(parseTimestampParam(value, 'start_time')).toBeUndefined();
  });

  it('parses unix milliseconds, including dates before the epoch', () => {
    expect(parseTimestampParam('0', 'start_time')).toBe(0);
    expect(parseTimestampParam('1700000000000', 'start_time')).toBe(1_700_000_000_000);
    expect(parseTimestampParam('-1', 'start_time')).toBe(-1);
    expect(parseTimestampParam('-210866803200000', 'start_time')).toBe(-210_866_803_200_000);
    expect(parseTimestampParam(String(Number.MAX_SAFE_INTEGER), 'start_time')).toBe(
      Number.MAX_SAFE_INTEGER
    );
  });

  it('keeps fractional milliseconds, which to_timestamp() accepts', () => {
    expect(parseTimestampParam('1700000000000.5', 'start_time')).toBe(1_700_000_000_000.5);
  });

  it.each([
    ['not a number', 'oops'],
    ['infinite', 'Infinity'],
    ['below the timestamptz range', '-210866803200001'],
    ['at the timestamptz upper bound', '9224318016000000'],
    ['above the timestamptz range', '9224318016000001'],
  ])('rejects a %s value', (_name, value) => {
    const error = getThrownError(() => parseTimestampParam(value, 'start_time'));

    expect(error).toBeInstanceOf(RequestError);
    expect(error).toMatchObject({ code: 'guard.invalid_input' });
  });
});
