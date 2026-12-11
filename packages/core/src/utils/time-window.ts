import RequestError from '#src/errors/RequestError/index.js';

// The range `timestamptz` can store, in unix milliseconds (4714 BC to 294276 AD).
const TIMESTAMPTZ_MIN_MS = -210_866_803_200_000;
const TIMESTAMPTZ_MAX_MS = 9_224_318_016_000_000;

/**
 * Parse a unix-ms string query param, or throw 400 with `guard.invalid_input`.
 * Returns `undefined` when the input is absent or blank.
 *
 * A blank value is treated as not supplied: `Number('')` and `Number('   ')` are both `0`, which
 * would turn a blank `start_time` into an explicit bound of epoch zero and drop the default window
 * of the hook recent-logs endpoint.
 *
 * Fractions and dates before the epoch are accepted because `to_timestamp()` handles them. Only
 * values outside the `timestamptz` range are rejected, since those are the ones that would reach
 * the database and surface as a server error instead of a 400.
 */
export const parseTimestampParam = (
  raw: string | undefined,
  paramName: string
): number | undefined => {
  if (raw === undefined || raw.trim() === '') {
    return undefined;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value < TIMESTAMPTZ_MIN_MS || value >= TIMESTAMPTZ_MAX_MS) {
    throw new RequestError({ code: 'guard.invalid_input', type: paramName });
  }
  return value;
};

/**
 * Validate a parsed time window: when both bounds are present, `start` must not
 * exceed `end`. Throws 400 with `log.invalid_time_window` otherwise.
 */
export const validateTimeWindow = (start: number | undefined, end: number | undefined): void => {
  if (start !== undefined && end !== undefined && start > end) {
    throw new RequestError({ code: 'log.invalid_time_window', status: 400 });
  }
};
