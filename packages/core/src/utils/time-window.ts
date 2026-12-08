import RequestError from '#src/errors/RequestError/index.js';

/**
 * Parse a unix-ms string query param into a safe integer, or throw 400 with
 * `guard.invalid_input`. Returns `undefined` when the input is absent.
 *
 * Rejecting blank input matters because `Number('')` and `Number('   ')` are both `0`, which
 * would turn a bounded window into an unbounded one (an empty `start_time` drops the lower bound
 * entirely). Rejecting values outside the safe integer range also keeps `to_timestamp()` from
 * raising on an out-of-range value, which would surface as a `500` instead of a `400`.
 */
export const parseTimestampParam = (
  raw: string | undefined,
  paramName: string
): number | undefined => {
  if (raw === undefined) {
    return undefined;
  }

  const value = raw.trim() === '' ? Number.NaN : Number(raw);
  if (!Number.isSafeInteger(value)) {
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
