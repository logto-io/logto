import { readonlyManagementApiScopes as schemasReadonlyManagementApiScopes } from '@logto/schemas/lib/seeds/management-api-scopes.js';
import { describe, expect, it } from 'vitest';

import { normalizeScopes, parseScopeString, readonlyManagementApiScopes } from './scopes.js';

const normalizeScopesFromJavaScript = normalizeScopes as unknown as (scopes: unknown) => unknown;

describe('readonlyManagementApiScopes', () => {
  it('should stay frozen and match @logto/schemas readonlyManagementApiScopes', () => {
    expect(Object.isFrozen(readonlyManagementApiScopes)).toBe(true);
    expect(readonlyManagementApiScopes.length).toBeGreaterThan(0);
    expect(readonlyManagementApiScopes).toEqual(schemasReadonlyManagementApiScopes);
    expect(readonlyManagementApiScopes.every((scope) => scope.startsWith('read:'))).toBe(true);
  });
});

describe('normalizeScopes', () => {
  it('should deduplicate exact scope values while preserving order', () => {
    expect(normalizeScopes(['read:users', 'create:users', 'read:users', 'update:users'])).toEqual([
      'read:users',
      'create:users',
      'update:users',
    ]);
  });

  it('should accept readonlyManagementApiScopes and explicit all', () => {
    expect(normalizeScopes(readonlyManagementApiScopes)).toEqual([...readonlyManagementApiScopes]);
    expect(normalizeScopes(['all'])).toEqual(['all']);
  });

  it('should reject an empty scope list', () => {
    expect(() => normalizeScopes([])).toThrow(new TypeError('Scopes must not be empty'));
  });

  it.each([null, undefined, 'read:users', 123, {}])(
    'should reject non-array input %p at runtime',
    (input) => {
      expect(() => normalizeScopesFromJavaScript(input)).toThrow(
        new TypeError('Scopes must be a non-empty array of strings')
      );
    }
  );

  it.each([
    [['']],
    [['   ']],
    [[' read:users']],
    [['read:users ']],
    [['read:users read:roles']],
    [['read:users\tread:roles']],
    [['read:users', '']],
    [[123]],
  ])('should reject invalid scope entry %j', (input) => {
    expect(() => normalizeScopesFromJavaScript(input)).toThrow(
      new TypeError('Each scope must be a non-empty string without whitespace')
    );
  });
});

describe('parseScopeString', () => {
  it('should return an empty set for empty or missing scope strings', () => {
    expect([...parseScopeString()]).toEqual([]);
    expect([...parseScopeString('')]).toEqual([]);
    expect([...parseScopeString('   \t\n  ')]).toEqual([]);
  });

  it('should parse and deduplicate space-delimited scopes', () => {
    expect([...parseScopeString('  read:roles   read:users\tread:roles  ')]).toEqual([
      'read:roles',
      'read:users',
    ]);
  });
});
