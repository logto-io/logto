/**
 * Split an OAuth `scope` string without validating or deduplicating scope names.
 *
 * @param scope - The scope string from a request, grant, or token.
 * @param separator - Defaults to the ASCII space (U+0020) defined by RFC 6749 §3.3.
 * Pass `/\s+/` to also split on other whitespace, such as tabs and newlines.
 * @returns Non-empty scope names in their original order, including duplicates.
 * Missing, empty, and separator-only inputs return `[]`.
 *
 * @example
 * ```ts
 * splitScope(' openid  profile openid '); // ['openid', 'profile', 'openid']
 * splitScope('openid\tprofile', /\s+/); // ['openid', 'profile']
 * ```
 */
export const splitScope = (scope?: string, separator: string | RegExp = ' '): string[] =>
  scope?.split(separator).filter(Boolean) ?? [];
