import { describe, expect, it } from 'vitest';

import { splitScope } from './scope.js';

describe('splitScope', () => {
  it('splits on spaces only and preserves repeated scopes in order', () => {
    expect(splitScope('  profile  email\topenid profile ')).toEqual([
      'profile',
      'email\topenid',
      'profile',
    ]);
  });

  it('returns an empty list for missing, empty, or space-only scopes', () => {
    expect(splitScope()).toEqual([]);
    expect(splitScope('')).toEqual([]);
    expect(splitScope('   ')).toEqual([]);
  });

  it('splits on other whitespace only when requested', () => {
    expect(splitScope('\topenid\nprofile  email ', /\s+/)).toEqual(['openid', 'profile', 'email']);
  });
});
