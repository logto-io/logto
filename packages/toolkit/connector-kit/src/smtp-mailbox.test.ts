import { describe, expect, it } from 'vitest';

import {
  emailAddressGuard,
  formatMailbox,
  parseMailbox,
  parseMailboxList,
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

  it('parses RFC 5322 comment-style mailbox as sender address with display name', () => {
    expect(parseSendFrom('custom@example.com (Operations)', fallbackEmail, fallbackName)).toEqual({
      email: 'custom@example.com',
      name: 'Operations',
    });
    expect(parseSendFrom('Acme Corp (US)', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: 'Acme Corp (US)',
    });
  });

  it('supports loose addresses when loose option is enabled', () => {
    expect(parseSendFrom('a@localhost', fallbackEmail, fallbackName, { loose: true })).toEqual({
      email: 'a@localhost',
    });
    expect(
      parseSendFrom('Support <support@例え.jp>', fallbackEmail, fallbackName, { loose: true })
    ).toEqual({
      email: 'support@例え.jp',
      name: 'Support',
    });
    expect(parseSendFrom('user@[127.0.0.1]', fallbackEmail, fallbackName, { loose: true })).toEqual(
      {
        email: 'user@[127.0.0.1]',
      }
    );
    expect(parseSendFrom('x!y@x.com', fallbackEmail, fallbackName, { loose: true })).toEqual({
      email: 'x!y@x.com',
    });
  });

  it('falls back to configured sender when sendFrom retains unresolved handlebars', () => {
    expect(parseSendFrom('{{application.name}}', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
    expect(
      parseSendFrom('{{application.name}} <support@example.com>', fallbackEmail, fallbackName)
    ).toEqual({
      email: fallbackEmail,
      name: fallbackName,
    });
  });

  it('falls back to configured sender on malformed leading bracket', () => {
    expect(parseSendFrom('<user@example.com', fallbackEmail, fallbackName)).toEqual({
      email: fallbackEmail,
      name: fallbackName,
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

  it('parses comment-style mailboxes and loose addresses', () => {
    expect(parseMailbox('custom@example.com (Operations)')).toEqual({
      email: 'custom@example.com',
      name: 'Operations',
    });
    expect(parseMailbox('support@例え.jp', { loose: true })).toEqual({ email: 'support@例え.jp' });
    expect(parseMailbox('用户@example.com', { loose: true })).toEqual({
      email: '用户@example.com',
    });
    expect(parseMailbox('a@localhost', { loose: true })).toEqual({ email: 'a@localhost' });
    expect(parseMailbox('user@[127.0.0.1]', { loose: true })).toEqual({
      email: 'user@[127.0.0.1]',
    });
    expect(parseMailbox('x!y@x.com', { loose: true })).toEqual({ email: 'x!y@x.com' });
  });

  it.each([
    '',
    '   ',
    '{{user.primaryEmail}}',
    'support@{{domain}}',
    '{{organization.name}} <support@example.com>',
    'invalid-address',
    'Support <not-an-email>',
    'Reply to foo@example.com',
    'support@example.com\r\nBcc: evil@example.com',
  ])('returns undefined for invalid mailbox %j', (input) => {
    expect(parseMailbox(input)).toBeUndefined();
  });
});

describe('parseMailboxList', () => {
  it('parses single and comma-separated mailbox lists in loose mode', () => {
    expect(parseMailboxList('a@x.com, b@x.com', { loose: true })).toBe('a@x.com, b@x.com');
    expect(parseMailboxList('"Ops, Team" <a@x.com>, b@x.com', { loose: true })).toBe(
      '"Ops, Team" <a@x.com>, b@x.com'
    );
    expect(parseMailboxList('support@例え.jp, a@localhost', { loose: true })).toBe(
      'support@例え.jp, a@localhost'
    );
    expect(parseMailboxList('custom@example.com (Operations)', { loose: true })).toBe(
      'Operations <custom@example.com>'
    );
  });

  it.each([
    '',
    '   ',
    '{{user.primaryEmail}}',
    'a@x.com, {{user.primaryEmail}}',
    'a@x.com, invalid',
    'a@x.com, ',
    'support@example.com\r\nBcc: evil@example.com',
    'support@example.com\r\nX-Evil:1',
  ])('returns undefined for invalid mailbox list %j', (input) => {
    expect(parseMailboxList(input, { loose: true })).toBeUndefined();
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
