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

  it('distinguishes an empty scope from a missing scope when keeping empty entries', () => {
    expect(splitScope('', { keepEmpty: true })).toEqual(['']);
    expect(splitScope(undefined, { keepEmpty: true })).toEqual([]);
  });
});
