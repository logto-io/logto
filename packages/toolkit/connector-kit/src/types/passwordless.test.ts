import { describe, expect, expectTypeOf, it } from 'vitest';
import { type z } from 'zod';

import {
  emailServiceBrandingGuard,
  maxSmsBrandNameLength,
  smsServiceBrandingGuard,
  urlRegEx,
} from './passwordless.js';

describe('urlRegEx', () => {
  it('does not treat dotted abbreviations or legal suffixes as URLs', () => {
    const sample = 'SomeCompany p.s.a. | os. Some Street 12/34 60-123 Poznań, PL | KRS 0001221212';
    expect(urlRegEx.test(sample)).toBe(false);
    expect(urlRegEx.test('Company p.s.a.')).toBe(false);
    expect(urlRegEx.test('Company P.S.A.')).toBe(false);
    expect(urlRegEx.test('Company S.A.')).toBe(false);
    expect(urlRegEx.test('Company P.C.')).toBe(false);
  });

  it('still detects http(s) URLs', () => {
    expect(urlRegEx.test('https://example.com')).toBe(true);
    expect(urlRegEx.test('prefix https://example.com/phish suffix')).toBe(true);
    expect(urlRegEx.test('HTTPS://Example.COM/path')).toBe(true);
  });

  it('still detects www.-prefixed hostnames', () => {
    expect(urlRegEx.test('www.example.com')).toBe(true);
    expect(urlRegEx.test('See WWW.EXAMPLE.COM for details')).toBe(true);
  });

  it('still detects bare domains without scheme or www', () => {
    expect(urlRegEx.test('example.com')).toBe(true);
    expect(urlRegEx.test('contact example.com only')).toBe(true);
    expect(urlRegEx.test('foo.bar/path')).toBe(true);
    expect(urlRegEx.test('x.y')).toBe(true);
    expect(urlRegEx.test('a.b.c.com')).toBe(true);
  });

  // Lookbehind is unsupported in Safari < 16.4 and throws at module load, breaking iOS 15 and older.
  it('does not use a lookbehind assertion (breaks iOS 15 and older Safari)', () => {
    expect(urlRegEx.source.includes('(?<')).toBe(false);
  });
});

describe('emailServiceBrandingGuard companyInformation', () => {
  it('accepts Polish company info containing p.s.a.', () => {
    const parsed = emailServiceBrandingGuard.safeParse({
      companyInformation:
        'SomeCompany p.s.a. | os. Some Street 12/34 60-123 Poznań, PL | KRS 0001221212',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects company info containing a bare domain', () => {
    const parsed = emailServiceBrandingGuard.safeParse({
      companyInformation: 'SomeCompany example.com',
    });
    expect(parsed.success).toBe(false);
  });
});

describe('emailServiceBrandingGuard senderName', () => {
  it('accepts dotted legal suffixes', () => {
    const parsed = emailServiceBrandingGuard.safeParse({
      senderName: 'SomeCompany S.A.',
    });
    expect(parsed.success).toBe(true);
  });
});

describe('smsServiceBrandingGuard', () => {
  it('accepts valid brand names, trims whitespace, and converts empty strings to undefined', () => {
    expectTypeOf<z.input<typeof smsServiceBrandingGuard>>().toEqualTypeOf<
      z.output<typeof smsServiceBrandingGuard>
    >();
    expect(smsServiceBrandingGuard.parse({})).toStrictEqual({});
    expect(smsServiceBrandingGuard.parse({ brandName: '   ' })).toStrictEqual({
      brandName: undefined,
    });
    expect(smsServiceBrandingGuard.parse({ brandName: '  Acme App  ' })).toEqual({
      brandName: 'Acme App',
    });
    expect(smsServiceBrandingGuard.parse({ brandName: 'Acme 2026' })).toEqual({
      brandName: 'Acme 2026',
    });
    expect(smsServiceBrandingGuard.parse({ brandName: 'Acme S.A.' })).toEqual({
      brandName: 'Acme S.A.',
    });
    for (const brandName of ['１２３４５６', '123A4567', '١٢٣商٤٥٦٧']) {
      expect(smsServiceBrandingGuard.parse({ brandName })).toEqual({ brandName });
    }
  });

  it('enforces the 20 UTF-16 code unit limit', () => {
    expect(
      smsServiceBrandingGuard.safeParse({ brandName: 'A'.repeat(maxSmsBrandNameLength) }).success
    ).toBe(true);
    expect(
      smsServiceBrandingGuard.safeParse({ brandName: 'A'.repeat(maxSmsBrandNameLength + 1) })
        .success
    ).toBe(false);
    // Surrogate pairs occupy 2 UTF-16 code units each.
    expect(smsServiceBrandingGuard.safeParse({ brandName: '🚀'.repeat(10) }).success).toBe(true);
    expect(smsServiceBrandingGuard.safeParse({ brandName: '🚀'.repeat(11) }).success).toBe(false);
  });

  it('rejects URLs, control/zero-width/bidi characters, and phone numbers', () => {
    for (const invalidBrandName of [
      'https://evil.com',
      'evil.com',
      'Acme\nCode',
      'Acme\u0000App',
      'Acme\u200BApp',
      '\u200B',
      'Acme\u202EApp',
      'Call +18005550199',
      '123-456-7',
      '(800) 555-0199',
      '123.456.7890',
      'Call +１８００５５５０１９９',
      'Call +١٨٠٠٥٥٥٠١٩٩',
      '800–555–0199',
      '800‑555‑0199',
      '１２３４５６７',
      '2026/12/09',
    ]) {
      expect(smsServiceBrandingGuard.safeParse({ brandName: invalidBrandName }).success).toBe(
        false
      );
    }
  });
});
