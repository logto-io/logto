import nock from 'nock';

import { type EmailTemplateDetails, TemplateType } from '@logto/connector-kit';

import createMailgunConnector from './index.js';
import { type MailgunConfig } from './types.js';

const getConfig = vi.fn();
// eslint-disable-next-line unicorn/no-useless-undefined
const getI18nEmailTemplate = vi.fn().mockResolvedValue(undefined);

const domain = 'example.com';
const apiKey = 'apiKey';
const connector = await createMailgunConnector({
  getConfig,
  getI18nEmailTemplate,
});
const baseConfig: Partial<MailgunConfig> = {
  domain,
  apiKey,
  from: 'foo@example.com',
};

describe('Mailgun connector template rendering', () => {
  afterEach(() => {
    nock.cleanAll();
    vi.clearAllMocks();
  });

  it('should preserve configured from and omit invalid replyTo when custom template fields render empty or invalid', async () => {
    const scope = nock('https://api.mailgun.net')
      .post(`/v3/${domain}/messages`)
      .basicAuth({ user: 'api', pass: apiKey })
      .reply((_, body, callback) => {
        const params = new URLSearchParams(body);
        expect(params.get('from')).toBe(baseConfig.from);
        expect(params.has('h:Reply-To')).toBe(false);
        callback(null, [200, 'OK']);
      });

    getI18nEmailTemplate.mockResolvedValueOnce({
      subject: 'Passcode {{code}}',
      content: 'Your passcode is {{code}}',
      replyTo: '{{user.primaryEmail}}',
      sendFrom: '  {{application.name}}  ',
    } satisfies EmailTemplateDetails);

    getConfig.mockResolvedValueOnce({
      ...baseConfig,
      deliveries: {},
    });

    await connector.sendMessage({
      to: 'bar@example.com',
      type: TemplateType.Generic,
      payload: { code: '123456', application: {}, user: {} },
    });

    expect(scope.isDone()).toBe(true);
  });

  it('should combine display-name-only sendFrom with configured from address', async () => {
    const scope = nock('https://api.mailgun.net')
      .post(`/v3/${domain}/messages`)
      .basicAuth({ user: 'api', pass: apiKey })
      .reply((_, body, callback) => {
        const params = new URLSearchParams(body);
        expect(params.get('from')).toBe(`My App <${baseConfig.from}>`);
        expect(params.get('to')).toBe('bar@example.com');
        expect(params.get('subject')).toBe('Passcode 123456');
        expect(params.get('html')).toBe('Your passcode is 123456');
        callback(null, [200, 'OK']);
      });

    getI18nEmailTemplate.mockResolvedValueOnce({
      subject: 'Passcode {{code}}',
      content: 'Your passcode is {{code}}',
      sendFrom: '{{application.name}}',
    } satisfies EmailTemplateDetails);

    getConfig.mockResolvedValueOnce({
      ...baseConfig,
      deliveries: {},
    });

    await connector.sendMessage({
      to: 'bar@example.com',
      type: TemplateType.Generic,
      payload: { code: '123456', application: { name: 'My App' } },
    });

    expect(scope.isDone()).toBe(true);
  });

  it('should omit empty optional delivery fields after rendering', async () => {
    const scope = nock('https://api.mailgun.net')
      .post(`/v3/${domain}/messages`)
      .basicAuth({ user: 'api', pass: apiKey })
      .reply((_, body, callback) => {
        const params = new URLSearchParams(body);
        expect(params.get('from')).toBe(baseConfig.from);
        expect(params.get('html')).toBe('<p>Code 123456</p>');
        expect(params.has('subject')).toBe(false);
        expect(params.has('text')).toBe(false);
        expect(params.has('h:Reply-To')).toBe(false);
        callback(null, [200, 'OK']);
      });

    getConfig.mockResolvedValueOnce({
      ...baseConfig,
      deliveries: {
        [TemplateType.Generic]: {
          subject: '{{application.name}}',
          html: '<p>Code {{code}}</p>',
          text: '{{application.description}}',
          replyTo: '{{user.primaryEmail}}',
        },
      },
    });

    await connector.sendMessage({
      to: 'bar@example.com',
      type: TemplateType.Generic,
      payload: { code: '123456', application: {}, user: {} },
    });

    expect(scope.isDone()).toBe(true);
  });

  it('should prioritize hosted template over inline html when a delivery config contains both', async () => {
    const scope = nock('https://api.mailgun.net')
      .post(`/v3/${domain}/messages`)
      .basicAuth({ user: 'api', pass: apiKey })
      .reply((_, body, callback) => {
        const params = new URLSearchParams(body);
        expect(params.get('template')).toBe('hosted-template');
        expect(params.get('h:X-Mailgun-Variables')).toBe(
          JSON.stringify({ app: 'Logto', code: '123456' })
        );
        expect(params.has('html')).toBe(false);
        callback(null, [200, 'OK']);
      });

    getConfig.mockResolvedValueOnce({
      ...baseConfig,
      deliveries: {
        [TemplateType.Generic]: {
          template: 'hosted-template',
          variables: { app: 'Logto' },
          html: '<p>Fallback html</p>',
          subject: 'Passcode {{code}}',
        },
      },
    });

    await connector.sendMessage({
      to: 'bar@example.com',
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });

    expect(scope.isDone()).toBe(true);
  });

  it('should accept internationalized addresses and comma-separated replyTo lists', async () => {
    const scope = nock('https://api.mailgun.net')
      .post(`/v3/${domain}/messages`)
      .basicAuth({ user: 'api', pass: apiKey })
      .reply((_, body, callback) => {
        const params = new URLSearchParams(body);
        expect(params.get('from')).toBe('support@例え.jp');
        expect(params.get('h:Reply-To')).toBe('a@x.com, b@x.com');
        callback(null, [200, 'OK']);
      });

    getI18nEmailTemplate.mockResolvedValueOnce({
      subject: 'Passcode {{code}}',
      content: 'Your passcode is {{code}}',
      sendFrom: 'support@例え.jp',
      replyTo: 'a@x.com, b@x.com',
    } satisfies EmailTemplateDetails);

    getConfig.mockResolvedValueOnce({
      ...baseConfig,
      deliveries: {},
    });

    await connector.sendMessage({
      to: 'bar@example.com',
      type: TemplateType.Generic,
      payload: { code: '123456' },
    });

    expect(scope.isDone()).toBe(true);
  });
});
