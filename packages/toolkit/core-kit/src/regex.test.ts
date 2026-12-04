import { describe, expect, it } from 'vitest';

import {
  dateRegEx,
  domainRegEx,
  emailOrEmailDomainRegEx,
  emailRegEx,
  isValidCustomTenantId,
} from './regex.js';

describe('Regular expressions should work as expected', () => {
  it('should allow valid domains that consists of 3 parts. E.g. foo.bar.com', () => {
    expect(domainRegEx.test('foo.bar.com')).toBe(true);
    expect(domainRegEx.test('foo1.bar.com')).toBe(true);
    expect(domainRegEx.test('foo.bar1.com')).toBe(true);
    expect(domainRegEx.test('1foo.bar.com')).toBe(true);
    expect(domainRegEx.test('f.bar.co')).toBe(true);
    expect(domainRegEx.test('f.b.com')).toBe(true);
    expect(domainRegEx.test('1.b.tk')).toBe(true);
  });

  it('should not allow domains that consists of 2 parts. E.g. bar.com', () => {
    expect(domainRegEx.test('bar.com')).toBe(false);
    expect(domainRegEx.test('b.co')).toBe(false);
  });

  it('should handle domains that contains dash in the middle. E.g. auth-gate.bar.com', () => {
    expect(domainRegEx.test('auth-gate.bar.com')).toBe(true);
    expect(domainRegEx.test('auth-.bar.com')).toBe(false);
    expect(domainRegEx.test('-auth.bar.com')).toBe(false);
    expect(domainRegEx.test('auth.bar-foo.com')).toBe(true);
  });

  describe('domainRegEx', () => {
    it('should not allow partial email address without proper domain', () => {
      expect(domainRegEx.test('foo.bar')).toBe(false);
      expect(domainRegEx.test('foo.bar@')).toBe(false);
      expect(domainRegEx.test('foo.bar@com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo.bar@.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@example')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@-example.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@example-.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@example..com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@example_.com')).toBe(false);
    });

    it('should allow full email address', () => {
      expect(emailOrEmailDomainRegEx.test('bar@example.com')).toBe(true);
      expect(emailOrEmailDomainRegEx.test('foo.bar@example.com')).toBe(true);
      expect(emailOrEmailDomainRegEx.test('foo.bar@example-bar.com')).toBe(true);
      expect(emailOrEmailDomainRegEx.test('foo+bar@example.com')).toBe(true);
      expect(emailOrEmailDomainRegEx.test('foo@example.c')).toBe(true);
    });

    it('should not allow partial full email address matches', () => {
      expect(emailOrEmailDomainRegEx.test('foo@example.com extra')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@example.com,extra')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo@example.com\n')).toBe(false);
    });

    it('should not allow partial email domain without @ mark', () => {
      expect(emailOrEmailDomainRegEx.test('foo.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('foo.bar.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('example')).toBe(false);
    });

    it('should allow email domain with @ mark', () => {
      expect(emailOrEmailDomainRegEx.test('@example.com')).toBe(true);
      expect(emailOrEmailDomainRegEx.test('@foo.bar.com')).toBe(true);
      expect(emailOrEmailDomainRegEx.test('@example-bar.com')).toBe(true);
    });

    it('should not allow invalid email domain with @ mark', () => {
      expect(emailOrEmailDomainRegEx.test('@example')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('@-example.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('@example-.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('@example..com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('@example_.com')).toBe(false);
      expect(emailOrEmailDomainRegEx.test('@example.com extra')).toBe(false);
    });
  });

  describe('emailRegEx', () => {
    it('should allow common email addresses', () => {
      expect(emailRegEx.test('foo@bar.com')).toBe(true);
      expect(emailRegEx.test('a.b+c@x.y.co')).toBe(true);
      expect(emailRegEx.test("o'brien@example.io")).toBe(true);
      expect(emailRegEx.test('用户@例子.广告')).toBe(true);
    });

    it('should not allow more than one @ or a list of addresses', () => {
      expect(emailRegEx.test('foo@bar@baz.com')).toBe(false);
      expect(emailRegEx.test('a@b.com,c@d.com')).toBe(false);
    });

    it('should not allow quoted, bracketed or empty domain labels', () => {
      expect(emailRegEx.test('"x"@b.com')).toBe(false);
      expect(emailRegEx.test('a@[1.2.3.4]')).toBe(false);
      expect(emailRegEx.test('a@b..com')).toBe(false);
      expect(emailRegEx.test('a@.b.com')).toBe(false);
      expect(emailRegEx.test('a@b.com.')).toBe(false);
    });

    it.each([
      ' ',
      '"',
      '(',
      ')',
      ',',
      ':',
      ';',
      '<',
      '>',
      '[',
      '\\',
      ']',
      '\u0001',
      '\u007F',
      '\u0085',
    ])('should not allow %j in the local part or domain', (character) => {
      expect(emailRegEx.test(`a${character}b@c.com`)).toBe(false);
      expect(emailRegEx.test(`a@b${character}c.com`)).toBe(false);
    });

    it('should reject long invalid input in linear time', () => {
      const start = performance.now();

      expect(emailRegEx.test('@.'.repeat(1024) + ' ')).toBe(false);
      expect(emailRegEx.test('a@' + 'b.'.repeat(16_384) + ' ')).toBe(false);
      expect(performance.now() - start).toBeLessThan(100);
    });
  });

  describe('dateRegEx', () => {
    it('should allow a full yyyy-MM-dd date', () => {
      expect(dateRegEx.test('2020-01-01')).toBe(true);
      expect(dateRegEx.test('1999-12-31')).toBe(true);
    });

    it('should not allow a valid date prefix followed by trailing input', () => {
      expect(dateRegEx.test('2020-01-01xyz')).toBe(false);
      expect(dateRegEx.test('2020-01-01T00:00:00Z')).toBe(false);
      expect(dateRegEx.test('2020-01-01 ')).toBe(false);
    });
  });

  it('should limit custom tenant IDs to 36 characters', () => {
    expect(isValidCustomTenantId('a'.repeat(36))).toBe(true);
    expect(isValidCustomTenantId('a'.repeat(37))).toBe(false);
  });
});
