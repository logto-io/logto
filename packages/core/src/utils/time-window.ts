import RequestError from '#src/errors/RequestError/index.js';

/**
 * Parse a unix-ms string query param, or throw 400 with `guard.invalid_input`.
 * Returns `undefined` when the input is absent or blank.
 *
 * A blank value is treated as not supplied: `Number('')` and `Number('   ')` are both `0`, which
 * would turn a blank `start_time` into an explicit bound of epoch zero and drop the default window
 * of the hook recent-logs endpoint.
 *
 * Fractions are accepted because they are valid millisecond timestamps and `to_timestamp()` handles
 * them. Values below zero or above `Number.MAX_SAFE_INTEGER` are rejected: the lower bound is below
 * the minimum `timestamptz`, and the upper bound can no longer be represented exactly, so both would
 * otherwise reach `to_timestamp()` and surface as a database error instead of a 400.
 */
export const parseTimestampParam = (
  raw: string | undefined,
  paramName: string
): number | undefined => {
  if (raw === undefined || raw.trim() === '') {
    return undefined;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) {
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
