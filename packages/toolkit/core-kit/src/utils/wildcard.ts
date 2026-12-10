const wildcard = '*';
const lineTerminatorRegEx = /[\n\r\u2028\u2029]/u;

type WildcardPatternOptions = {
  /** Whether a `*` may match an empty run of characters. */
  allowEmptyRuns: boolean;
};

/* eslint-disable @silverhand/fp/no-let, @silverhand/fp/no-mutation -- the searches advance index cursors in place */
/**
 * Returns the Knuth-Morris-Pratt prefix table of `needle`: entry `index` is the length of the
 * longest proper prefix of `needle.slice(0, index + 1)` that is also its suffix.
 */
const buildPrefixTable = (needle: string) => {
  const table = new Int32Array(needle.length);
  let matched = 0;

  for (let index = 1; index < needle.length; index += 1) {
    while (matched > 0 && needle[index] !== needle[matched]) {
      matched = table[matched - 1] ?? 0;
    }

    if (needle[index] === needle[matched]) {
      matched += 1;
    }

    table[index] = matched;
  }

  return table;
};

/**
 * Returns the first index at or after `from` where `needle` occurs in `text`, or -1. Uses the
 * Knuth-Morris-Pratt search, so it runs in O(text.length + needle.length) time for any input.
 */
const indexOfFrom = (text: string, needle: string, from: number) => {
  if (needle.length === 0) {
    return from <= text.length ? from : -1;
  }

  const table = buildPrefixTable(needle);
  let matched = 0;

  for (let index = from; index < text.length; index += 1) {
    while (matched > 0 && text[index] !== needle[matched]) {
      matched = table[matched - 1] ?? 0;
    }

    if (text[index] === needle[matched]) {
      matched += 1;
    }

    if (matched === needle.length) {
      return index - needle.length + 1;
    }
  }

  return -1;
};

/**
 * Returns whether `pattern` matches the whole `value`. Each `*` matches a run of characters that
 * contains no line terminator (LF, CR, U+2028 or U+2029), and that run may be empty only when
 * `allowEmptyRuns` is true. Every other character matches only itself.
 *
 * Runs in O(pattern.length + value.length) time.
 */
export const matchesWildcardPattern = (
  pattern: string,
  value: string,
  { allowEmptyRuns }: WildcardPatternOptions
) => {
  const segments = pattern.split(wildcard);

  if (segments.length === 1) {
    return pattern === value;
  }

  const head = segments[0] ?? '';
  const tail = segments.at(-1) ?? '';
  const minRunLength = allowEmptyRuns ? 0 : 1;

  if (!value.startsWith(head)) {
    return false;
  }

  let position = head.length;

  // Taking each segment at its earliest occurrence is never worse than a later one: it leaves the
  // most room for the segments after it, and a later occurrence only lengthens the run before it.
  for (const segment of segments.slice(1, -1)) {
    const index = indexOfFrom(value, segment, position + minRunLength);

    if (index === -1 || lineTerminatorRegEx.test(value.slice(position, index))) {
      return false;
    }

    position = index + segment.length;
  }

  const tailStart = value.length - tail.length;

  return (
    tailStart >= position + minRunLength &&
    value.endsWith(tail) &&
    !lineTerminatorRegEx.test(value.slice(position, tailStart))
  );
};
/* eslint-enable @silverhand/fp/no-let, @silverhand/fp/no-mutation */
