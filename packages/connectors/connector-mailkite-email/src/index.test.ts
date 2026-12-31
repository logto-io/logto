import nock from 'nock';

import { ConnectorErrorCodes, TemplateType } from '@logto/connector-kit';

import createConnector from './index.js';
import type { MailKiteEmailConfig } from './types.js';
import { ContentType } from './types.js';

const getConfig = vi.fn();
// eslint-disable-next-line unicorn/no-useless-undefined
const getI18nEmailTemplate = vi.fn().mockResolvedValue(undefined);

const connector = await createConnector({ getConfig, getI18nEmailTemplate });

const sender = 'noreply@example.com';
const toEmail = 'test@example.com';

const mockedConfig: MailKiteEmailConfig = {
  apiKey: 'mk_test_api_key_123',
  sender,
  senderName: 'Logto Test',
  templates: [
    {
      usageType: TemplateType.SignIn,
      type: ContentType.Text,
      subject: 'Sign-In Code',
      content: 'Your code is {{code}}',
    },
    {
      usageType: TemplateType.Register,
      type: ContentType.Text,
      subject: 'Registration Code',
      content: 'Your code is {{code}}',
    },
    {
      usageType: TemplateType.ForgotPassword,
      type: ContentType.Text,
      subject: 'Password Reset Code',
      content: 'Your code is {{code}}',
    },
    {
      usageType: TemplateType.Generic,
      type: ContentType.Text,
      subject: 'Verification Code',
      content: 'Your code is {{code}}',
    },
  ],
};

const nockMessages = (expectation: Record<string, unknown>) =>
  nock('https://api.mailkite.dev')
    .post('/v1/send')
    .matchHeader('authorization', `Bearer ${mockedConfig.apiKey}`)
    .reply((_, body, callback) => {
      expect(body).toMatchObject(expectation);
      callback(null, [200, { id: 'msg_test', status: 'queued' }]);
    });

describe('MailKite Email connector', () => {
  beforeEach(() => {
    nock.cleanAll();
    getI18nEmailTemplate.mockReset();
    // eslint-disable-next-line unicorn/no-useless-undefined
    getI18nEmailTemplate.mockResolvedValue(undefined);
  });

  it('should send a plain-text email with the default template', async () => {
    nockMessages({
      from: `Logto Test <${sender}>`,
      to: [toEmail],
      subject: 'Verification Code',
      text: 'Your code is 123456',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });

    expect(nock.isDone()).toBe(true);
  });

  it('should send an html email when the template type is html', async () => {
    nockMessages({
      from: `Logto Test <${sender}>`,
      to: [toEmail],
      subject: 'Organization invitation',
      html: '<p>Your link is https://example.com</p>',
    });

    getConfig.mockResolvedValue({
      ...mockedConfig,
      templates: [
        ...mockedConfig.templates,
        {
          usageType: TemplateType.OrganizationInvitation,
          type: ContentType.Html,
          subject: 'Organization invitation',
          content: '<p>Your link is {{link}}</p>',
        },
      ],
    });

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.OrganizationInvitation,
      payload: { link: 'https://example.com' },
    });

    expect(nock.isDone()).toBe(true);
  });

  it('should send an email with a custom i18n template', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom Passcode {{code}}',
      content: '<p>Your passcode is {{code}}</p>',
      contentType: 'text/html',
      sendFrom: '{{application.name}} <noreply@example.com>',
    });

    nockMessages({
      from: 'Test App <noreply@example.com>',
      to: [toEmail],
      subject: 'Custom Passcode 123456',
      html: '<p>Your passcode is 123456</p>',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: {
        code: '123456',
        application: { name: 'Test App' },
      },
    });

    expect(nock.isDone()).toBe(true);
  });

  it('should send replyTo when the custom template provides replyTo', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Passcode {{code}}',
      content: 'Your passcode is {{code}}',
      contentType: 'text/plain',
      replyTo: 'Support <support@{{domain}}>',
    });

    nockMessages({
      from: `Logto Test <${sender}>`,
      to: [toEmail],
      subject: 'Passcode 123456',
      text: 'Your passcode is 123456',
      replyTo: 'Support <support@example.com>',
    });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456', domain: 'example.com' },
    });

    expect(nock.isDone()).toBe(true);
  });

  it('should omit replyTo when the custom template replyTo does not render to a valid email', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Passcode {{code}}',
      content: 'Your passcode is {{code}}',
      contentType: 'text/plain',
      replyTo: 'not-an-email',
    });

    nock('https://api.mailkite.dev')
      .post('/v1/send')
      .reply((_, body, callback) => {
        expect(body).not.toHaveProperty('replyTo');
        callback(null, [200, { id: 'msg_test', status: 'queued' }]);
      });

    getConfig.mockResolvedValue(mockedConfig);

    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });

    expect(nock.isDone()).toBe(true);
  });

  it('should reject a config without the required generic template', async () => {
    getConfig.mockResolvedValue({
      ...mockedConfig,
      templates: mockedConfig.templates.filter(
        (template) => template.usageType !== TemplateType.Generic
      ),
    });

    await expect(
      connector.sendMessage({
        to: toEmail,
        type: TemplateType.BindMfa,
        payload: { code: '123456' },
      })
    ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidConfig });
  });

  it('should wrap API errors in ConnectorError', async () => {
    nock('https://api.mailkite.dev')
      .post('/v1/send')
      .reply(401, { error: 'invalid_api_key', message: 'API key is invalid' });

    getConfig.mockResolvedValue(mockedConfig);

    await expect(
      connector.sendMessage({
        to: toEmail,
        type: TemplateType.Generic,
        payload: { code: '123456' },
      })
    ).rejects.toMatchObject({ code: ConnectorErrorCodes.General });
  });
});
