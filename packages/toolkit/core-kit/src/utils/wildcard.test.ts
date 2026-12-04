import { describe, expect, it } from 'vitest';

import { matchesWildcardPattern } from './wildcard.js';

const allowEmptyRuns = { allowEmptyRuns: true };
const requireNonEmptyRuns = { allowEmptyRuns: false };

describe('matchesWildcardPattern', () => {
  it('matches the whole value', () => {
    expect(matchesWildcardPattern('foo', 'foo', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('foo', 'fo', allowEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('foo*', 'xfoo', allowEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('*foo', 'foox', allowEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('Foo*', 'foox', allowEmptyRuns)).toBe(false);
  });

  it('lets `*` match an empty run only when allowed', () => {
    expect(matchesWildcardPattern('foo*', 'foo', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('f**o', 'fo', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('foo*', 'foo', requireNonEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('f**o', 'fxo', requireNonEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('f**o', 'fxyo', requireNonEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('a*b*', 'axyb', requireNonEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('a*b*', 'axybz', requireNonEmptyRuns)).toBe(true);
  });

  it('backtracks to the most recent `*` on a mismatch', () => {
    expect(matchesWildcardPattern('*ab', 'aab', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('*a*b*', 'xbxaxbx', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('*a*b*', 'xbxax', allowEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('*a*b', 'xaxb', requireNonEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('*a*b', 'aab', requireNonEmptyRuns)).toBe(false);
  });

  it('treats every other pattern character literally', () => {
    expect(matchesWildcardPattern('a.+?(*', 'a.+?(b', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('a.+?(*', 'axxxxb', allowEmptyRuns)).toBe(false);
  });

  it('matches a line terminator in the pattern only literally', () => {
    expect(matchesWildcardPattern('a*\nb', 'a\nb', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('*\n', '\na\n', allowEmptyRuns)).toBe(false);
  });

  it('treats `*` in the value as a literal character', () => {
    expect(matchesWildcardPattern('foo*', 'foo*bar', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('*x', '*x', requireNonEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('f*', '*', allowEmptyRuns)).toBe(false);
  });

  it('lets `*` match whitespace other than line terminators', () => {
    expect(matchesWildcardPattern('a*b', 'a\t\u0085b', allowEmptyRuns)).toBe(true);
    expect(matchesWildcardPattern('a*b', 'a\t\u0085b', requireNonEmptyRuns)).toBe(true);
  });

  it.each([
    ['before the end', `*${'a'.repeat(5000)}`, `${'a'.repeat(40_000)}b`],
    ['between wildcards', `*${'a'.repeat(5000)}b*`, 'a'.repeat(40_000)],
    [
      'with a different character in the middle',
      `*${'a'.repeat(30_000)}b${'a'.repeat(30_000)}*`,
      'a'.repeat(120_000),
    ],
  ])('returns quickly for a long literal %s', (_, pattern, value) => {
    const start = performance.now();
    expect(matchesWildcardPattern(pattern, value, allowEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern(pattern, value, requireNonEmptyRuns)).toBe(false);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it.each(['\n', '\r', '\u2028', '\u2029'])('does not let `*` match %j', (terminator) => {
    expect(matchesWildcardPattern('a*b', `a${terminator}b`, allowEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('a*b', `a${terminator}b`, requireNonEmptyRuns)).toBe(false);
    expect(matchesWildcardPattern('a*', `a${terminator}`, allowEmptyRuns)).toBe(false);
  });
});
