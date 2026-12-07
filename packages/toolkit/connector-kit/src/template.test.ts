import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  optionalHeaderStringGuard,
  optionalMailboxGuard,
  optionalMailboxListGuard,
  optionalNonEmptyStringGuard,
  renderEmailTemplate,
  renderTemplate,
} from './template.js';

describe('renderTemplate', () => {
  const customTemplateGuard = z.object({
    subject: optionalHeaderStringGuard,
    text: optionalNonEmptyStringGuard,
    replyTo: optionalMailboxGuard,
    variables: z.record(z.unknown()).optional(),
  });

  it('interpolates top-level string fields before validating with the guard', () => {
    const result = renderTemplate(
      {
        subject: ' Welcome {{user.name}} ',
        text: 'Code: {{code}}',
        replyTo: 'Support <support@{{domain}}>',
        variables: { foo: 'bar' },
      },
      { code: '123456', domain: 'example.com', user: { name: 'Ada' } },
      customTemplateGuard
    );

    expect(result).toEqual({
      subject: 'Welcome Ada',
      text: 'Code: 123456',
      replyTo: { email: 'support@example.com', name: 'Support' },
      variables: { foo: 'bar' },
    });
  });

  it('normalizes optional fields to undefined when interpolation produces empty or invalid values', () => {
    const result = renderTemplate(
      {
        subject: '{{user.name}}',
        text: '   {{user.bio}}   ',
        replyTo: '{{user.primaryEmail}}',
      },
      { user: {} },
      customTemplateGuard
    );

    expect(result).toEqual({
      subject: undefined,
      text: undefined,
      replyTo: undefined,
    });
  });
});

describe('renderEmailTemplate', () => {
  it('renders all email template fields in one call', () => {
    const rendered = renderEmailTemplate(
      {
        subject: 'Passcode {{code}}',
        content: '<p>Your passcode is {{code}}</p>',
        contentType: 'text/html',
        sendFrom: ' {{application.name}} ',
        replyTo: ' support@{{domain}} ',
      },
      { code: '123456', domain: 'example.com', application: { name: 'Logto' } }
    );

    expect(rendered).toEqual({
      subject: 'Passcode 123456',
      content: '<p>Your passcode is 123456</p>',
      contentType: 'text/html',
      sendFrom: 'Logto',
      replyTo: { email: 'support@example.com' },
    });
  });

  it('drops replyTo and sendFrom when rendered values are empty or whitespace-only', () => {
    const rendered = renderEmailTemplate(
      {
        subject: 'Passcode {{code}}',
        content: 'Your passcode is {{code}}',
        sendFrom: '  {{application.name}}  ',
        replyTo: '{{user.primaryEmail}}',
      },
      { code: '123456', application: {}, user: {} }
    );

    expect(rendered).toEqual({
      subject: 'Passcode 123456',
      content: 'Your passcode is 123456',
      contentType: undefined,
      sendFrom: undefined,
      replyTo: undefined,
    });
  });

  it('drops invalid or unresolved replyTo and unresolved sendFrom', () => {
    const rendered = renderEmailTemplate(
      {
        subject: 'Passcode {{code}}',
        content: 'Your passcode is {{code}}',
        sendFrom: '{{application.name}}',
        replyTo: '{{organization.replyTo}}',
      },
      { code: '123456' }
    );

    expect(rendered).toEqual({
      subject: 'Passcode 123456',
      content: 'Your passcode is 123456',
      contentType: undefined,
      sendFrom: undefined,
      replyTo: undefined,
    });
  });

  it('supports loose mailbox headers via optionalMailboxListGuard', () => {
    const guard = z.object({
      replyTo: optionalMailboxListGuard,
    });

    expect(
      renderTemplate({ replyTo: 'support@{{domain}}, a@localhost' }, { domain: '例え.jp' }, guard)
    ).toEqual({
      replyTo: 'support@例え.jp, a@localhost',
    });

    expect(renderTemplate({ replyTo: 'Acme, Inc. <a@x.com>' }, {}, guard)).toEqual({
      replyTo: 'Acme, Inc. <a@x.com>',
    });

    expect(renderTemplate({ replyTo: 'support@example.com (Billing, EU)' }, {}, guard)).toEqual({
      replyTo: 'support@example.com (Billing, EU)',
    });

    expect(renderTemplate({ replyTo: '{{user.primaryEmail}}' }, {}, guard)).toEqual({
      replyTo: undefined,
    });

    expect(
      renderTemplate({ replyTo: 'Reply to <{{user.primaryEmail}}>' }, { user: {} }, guard)
    ).toEqual({
      replyTo: undefined,
    });
  });

  it('strips header control characters from sendFrom and replyTo', () => {
    const rendered = renderEmailTemplate(
      {
        subject: 'Passcode {{code}}',
        content: 'Your passcode is {{code}}',
        sendFrom: 'Acme\r\nSupport',
        replyTo: 'Support\r\n <support@example.com>',
      },
      { code: '123456' }
    );

    expect(rendered).toEqual({
      subject: 'Passcode 123456',
      content: 'Your passcode is 123456',
      contentType: undefined,
      sendFrom: 'AcmeSupport',
      replyTo: { email: 'support@example.com', name: 'Support' },
    });
  });
});
