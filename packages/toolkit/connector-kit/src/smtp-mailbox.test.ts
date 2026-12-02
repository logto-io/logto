import { describe, expect, it } from 'vitest';

import {
  emailAddressGuard,
  formatMailbox,
  parseMailbox,
  parseSendFrom,
  sanitizeMailboxAddress,
  sanitizeMailboxDisplayName,
  stripHeaderControlChars,
} from './smtp-mailbox.js';

describe('stripHeaderControlChars', () => {
  it('removes CR/LF from header values', () => {
    expect(stripHeaderControlChars('a\rb\nc')).toBe('abc');
  });
});

describe('parseSendFrom', () => {
  const fallbackEmail = 'noreply@example.com';
  const fallbackName = 'Logto';

  it('parses a simple mailbox', () => {
    expect(parseSendFrom('Support <support@example.com>', fallbackEmail)).toEqual({
      email: 'support@example.com',
      name: 'Support',
    });
  });

  it('parses mailbox when display name contains angle brackets', () => {
    expect(parseSendFrom('My <App> <support@example.com>', fallbackEmail)).toEqual({
      email: 'support@example.com',
      name: 'My App',
    });
  });

  it('strips inner angle brackets from a malformed mailbox address', () => {
    expect(parseSendFrom('Brand <bad<addr@example.com>', fallbackEmail)).toEqual({
      email: 'badaddr@example.com',
      name: 'Brand',
    });
  });

  it('uses fallback email when sendFrom is display name only', () => {
    expect(parseSendFrom('Test App', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: 'Test App',
    });
  });

  it('accepts a bare email address', () => {
    expect(parseSendFrom('support@example.com', fallbackEmail)).toEqual({
      email: 'support@example.com',
      name: undefined,
    });
  });

  it('falls back to configured sender when renderedSendFrom is empty or whitespace', () => {
    expect(parseSendFrom('', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
    expect(parseSendFrom('   \r\n  ', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
  });

  it('falls back to configured sender when mailbox override has an invalid email', () => {
    expect(parseSendFrom('Foo <not-an-email>', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
    expect(parseSendFrom('Foo <{{user.primaryEmail}}>', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
  });

  it('falls back to configured sender when bare address override is invalid', () => {
    expect(parseSendFrom('support@{{domain}}', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
  });

  it('handles fallbackEmail that already includes a display name or angle brackets', () => {
    expect(parseSendFrom('Custom Name', 'Logto <noreply@logto.io>')).toEqual({
      email: 'noreply@logto.io',
      name: 'Custom Name',
    });
    expect(parseSendFrom('Foo <invalid>', 'Logto <noreply@logto.io>')).toEqual({
      email: 'noreply@logto.io',
      name: 'Logto',
    });
    expect(parseSendFrom('Custom Name', '<notice@test.smtp>')).toEqual({
      email: 'notice@test.smtp',
      name: 'Custom Name',
    });
  });

  it('keeps unresolved display-name handlebars as display name', () => {
    expect(parseSendFrom('{{application.name}}', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: '{{application.name}}',
    });
  });
});

describe('emailAddressGuard', () => {
  it('trims whitespace and strips control characters from valid addresses', () => {
    expect(emailAddressGuard.parse(' support@example.com\r\n ')).toBe('support@example.com');
  });

  it.each(['', '   ', '{{user.primaryEmail}}', 'support@{{domain}}', 'invalid-address'])(
    'rejects invalid address %j',
    (input) => {
      expect(emailAddressGuard.safeParse(input).success).toBe(false);
    }
  );
});

describe('parseMailbox', () => {
  it('parses a bare email address', () => {
    expect(parseMailbox(' support@example.com ')).toEqual({ email: 'support@example.com' });
  });

  it('parses a named mailbox and sanitizes display name', () => {
    expect(parseMailbox('Support <support@example.com>')).toEqual({
      email: 'support@example.com',
      name: 'Support',
    });
    expect(parseMailbox('My <App> <support@example.com>')).toEqual({
      email: 'support@example.com',
      name: 'My App',
    });
  });

  it('parses a bracketed email without display name', () => {
    expect(parseMailbox('<support@example.com>')).toEqual({ email: 'support@example.com' });
  });

  it.each([
    '',
    '   ',
    '{{user.primaryEmail}}',
    'support@{{domain}}',
    'invalid-address',
    'Support <not-an-email>',
    'Reply to foo@example.com',
    'support@example.com\r\nBcc: evil@example.com',
  ])('returns undefined for invalid mailbox %j', (input) => {
    expect(parseMailbox(input)).toBeUndefined();
  });
});

describe('formatMailbox', () => {
  it('formats name and email', () => {
    expect(formatMailbox('support@example.com', 'Support')).toBe('Support <support@example.com>');
  });

  it('sanitizes display names with angle brackets', () => {
    expect(formatMailbox('support@example.com', 'My <App>')).toBe('My App <support@example.com>');
  });
});

describe('sanitizeMailboxAddress', () => {
  it('strips angle brackets from addresses', () => {
    expect(sanitizeMailboxAddress('bad<addr@example.com')).toBe('badaddr@example.com');
  });
});

describe('sanitizeMailboxDisplayName', () => {
  it('strips angle brackets from display names', () => {
    expect(sanitizeMailboxDisplayName('My <App>')).toBe('My App');
  });
});
