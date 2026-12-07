import nock from 'nock';

import { ConnectorError, TemplateType } from '@logto/connector-kit';

import createConnector from './index.js';
import { mockedConfig, mockedGenericEmailParameters, toEmail } from './mock.js';

const getConfig = vi.fn();
const getI18nEmailTemplate = vi.fn().mockResolvedValue(null);

const connector = await createConnector({ getConfig, getI18nEmailTemplate });

const apiOrigin = 'https://mailjunky.ai';

const parseBody = (body: unknown): Record<string, unknown> => {
  if (typeof body === 'string') {
    return JSON.parse(body) as Record<string, unknown>;
  }

  if (Buffer.isBuffer(body)) {
    return JSON.parse(body.toString()) as Record<string, unknown>;
  }

  return body as Record<string, unknown>;
};

const nockSend = (expected: Record<string, unknown>) =>
  nock(apiOrigin)
    .post('/api/v1/emails/send')
    .matchHeader('authorization', `Bearer ${mockedConfig.apiKey}`)
    .reply((_, body, callback) => {
      expect(parseBody(body)).toMatchObject(expected);
      callback(null, [200, 'OK']);
    });

describe('MailJunky connector', () => {
  beforeEach(() => {
    nock.cleanAll();
    getI18nEmailTemplate.mockResolvedValue(null);
  });

  it('should send generic email with default config', async () => {
    nockSend(mockedGenericEmailParameters);

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('strips control characters and angle brackets from the From display name', async () => {
    const maliciousName = 'Evil\r\n<\n>Suffix';
    nockSend({
      ...mockedGenericEmailParameters,
      from: `EvilSuffix <${mockedConfig.fromEmail}>`,
    });

    getConfig.mockResolvedValue({
      ...mockedConfig,
      fromName: maliciousName,
    });

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('should fall back to generic template if usage-specific template not found', async () => {
    nockSend(mockedGenericEmailParameters);
    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.BindMfa,
      payload: { code: '123456' },
    });
  });

  it('should throw error if required template (generic) is not found', async () => {
    getConfig.mockResolvedValue({
      ...mockedConfig,
      templates: mockedConfig.templates.filter(
        (template) => template.usageType !== TemplateType.Generic
      ),
    });

    await expect(
      connector.sendMessage({
        to: toEmail,
        type: TemplateType.OrganizationInvitation,
        payload: { link: 'https://example.com' },
      })
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      '[Error: ConnectorError: {"issues":[{"code":"custom","message":"Missing required templates for usageType: Generic","path":["templates"]}],"name":"ZodError"}]'
    );
  });

  it('should send organization invitation email with default config', async () => {
    nockSend({
      from: mockedGenericEmailParameters.from,
      to: mockedGenericEmailParameters.to,
      subject: 'Organization invitation',
      text: 'Your link is https://example.com',
    });

    getConfig.mockResolvedValue({
      ...mockedConfig,
      templates: [
        ...mockedConfig.templates,
        {
          usageType: TemplateType.OrganizationInvitation,
          type: 'text/plain',
          subject: 'Organization invitation',
          content: 'Your link is {{link}}',
        },
      ],
    });

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.OrganizationInvitation,
      payload: { link: 'https://example.com' },
    });
  });

  it('should send email with custom i18n template', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Passcode {{code}}',
      content: '<p>Your passcode is {{code}}</p>',
      contentType: 'text/html',
      sendFrom: '{{application.name}}',
    });

    nockSend({
      from: `Test app <${mockedConfig.fromEmail}>`,
      to: toEmail,
      subject: 'Passcode 123456',
      html: '<p>Your passcode is 123456</p>',
      text: 'Your passcode is 123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: {
        code: '123456',
        application: { name: 'Test app' },
      },
    });
  });

  it('should send the replyTo of the custom i18n template as reply_to', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Passcode {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      replyTo: ' support+{{code}}@example.com ',
    });

    nockSend({
      reply_to: 'support+123456@example.com',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });

    expect(nock.isDone()).toBe(true);
  });

  it.each(['{{user.primaryEmail}}', '{{organization.email}}', 'invalid-address'])(
    'should omit reply_to when %s does not render to a valid email',
    async (replyTo) => {
      getI18nEmailTemplate.mockResolvedValue({
        subject: 'Passcode {{code}}',
        content: '<p>{{code}}</p>',
        replyTo,
      });
      getConfig.mockResolvedValue(mockedConfig);

      const scope = nock(apiOrigin)
        .post('/api/v1/emails/send', (body) => !Object.hasOwn(parseBody(body), 'reply_to'))
        .reply(200, 'OK');

      await connector.sendMessage({
        to: toEmail,
        type: TemplateType.Generic,
        payload: { code: '123456', user: {} },
      });

      expect(scope.isDone()).toBe(true);
    }
  );

  it.each(['  {{application.name}}  ', 'support@{{domain}}', 'Foo <not-an-email>'])(
    'should fall back to configured sender when sendFrom %j renders empty or invalid address',
    async (sendFrom) => {
      getI18nEmailTemplate.mockResolvedValue({
        subject: 'Passcode {{code}}',
        content: '<p>{{code}}</p>',
        contentType: 'text/html',
        sendFrom,
      });

      nockSend({
        from: mockedGenericEmailParameters.from,
      });

      getConfig.mockResolvedValue(mockedConfig);

      await connector.sendMessage({
        to: toEmail,
        type: TemplateType.Generic,
        payload: { code: '123456', application: {} },
      });

      expect(nock.isDone()).toBe(true);
    }
  );

  it('should send plain-text email when custom template contentType is text/plain', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Plain {{code}}',
      content: 'Your code is {{code}}',
      contentType: 'text/plain',
      sendFrom: 'Plain Sender',
    });

    nockSend({
      from: `Plain Sender <${mockedConfig.fromEmail}>`,
      to: toEmail,
      subject: 'Plain 123456',
      text: 'Your code is 123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('should allow sendFrom to override email address when formatted as mailbox', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Mailbox {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      sendFrom: 'Foo <notice@example.com>',
    });

    nockSend({
      from: 'Foo <notice@example.com>',
      to: toEmail,
      subject: 'Mailbox 123456',
      html: '<p>123456</p>',
      text: '123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('strips angle brackets from sendFrom mailbox address so From stays a single token', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Mailbox {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      // One closing `>` so the mailbox form matches; inner `<` in the addr must not break `Name <addr>`.
      sendFrom: 'Brand <bad<addr@example.com>',
    });

    nockSend({
      from: 'Brand <badaddr@example.com>',
      to: toEmail,
      subject: 'Mailbox 123456',
      html: '<p>123456</p>',
      text: '123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('strips SMTP header control characters from sendFrom mailbox display name', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Mailbox {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      sendFrom: 'Legit\r\nBcc: evil@example.com <notice@example.com>',
    });

    nockSend({
      from: 'LegitBcc: evil@example.com <notice@example.com>',
      to: toEmail,
      subject: 'Mailbox 123456',
      html: '<p>123456</p>',
      text: '123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('strips control characters from sendFrom when treated as display name with fallback address', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Mailbox {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      sendFrom: 'Display\r\nX-Evil: 1',
    });

    nockSend({
      from: `DisplayX-Evil: 1 <${mockedConfig.fromEmail}>`,
      to: toEmail,
      subject: 'Mailbox 123456',
      html: '<p>123456</p>',
      text: '123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('normalizes sendFrom email-only form that contains CR/LF before the domain', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Mailbox {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      sendFrom: 'notice\r\n@example.com',
    });

    nockSend({
      from: 'notice@example.com',
      to: toEmail,
      subject: 'Mailbox 123456',
      html: '<p>123456</p>',
      text: '123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('should derive safe plain-text from malformed HTML', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Malformed',
      content: 'Hello <script',
      contentType: 'text/html',
      sendFrom: 'Sender',
    });

    nockSend({
      from: `Sender <${mockedConfig.fromEmail}>`,
      to: toEmail,
      subject: 'Malformed',
      html: 'Hello <script',
      text: 'Hello script',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: {},
    });
  });

  it.each([
    ['support@例え.jp', 'support@例え.jp'],
    ['a@localhost', 'a@localhost'],
    ['x!y@x.com', 'x!y@x.com'],
    ['support@example.com (Billing, EU)', '"Billing, EU" <support@example.com>'],
  ])('should accept loose sendFrom override %j as %j', async (sendFrom, expectedFrom) => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Mailbox {{code}}',
      content: '<p>{{code}}</p>',
      contentType: 'text/html',
      sendFrom,
    });
    nockSend({ from: expectedFrom, to: toEmail });
    getConfig.mockResolvedValue(mockedConfig);
    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });
  });

  it('should throw when MailJunky returns HTTP error', async () => {
    nock(apiOrigin).post('/api/v1/emails/send').reply(400, { message: 'bad request' });

    getConfig.mockResolvedValue(mockedConfig);

    await expect(
      connector.sendMessage({
        to: toEmail,
        type: TemplateType.Generic,
        payload: { code: '123456' },
      })
    ).rejects.toThrow(ConnectorError);
  });
});
