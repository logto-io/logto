import nock from 'nock';

import { ConnectorError, ConnectorErrorCodes, TemplateType } from '@logto/connector-kit';
import * as connectorKit from '@logto/connector-kit';

import { baseUrl, patternEndpoint, simpleEndpoint } from './constant.js';
import createConnector, { normalizeRecipient } from './index.js';
import { mockedConfig, successResponse } from './mock.js';
import { farazSmsConfigGuard } from './types.js';

const getConfig = vi.fn();
const patternUrl = new URL(patternEndpoint);
const simpleUrl = new URL(simpleEndpoint);

const createSendMessage = async () => {
  const connector = await createConnector({ getConfig });

  return connector.sendMessage;
};

const expectApiKeyHeader = (headers: Record<string, string | string[] | undefined>) => {
  expect(headers['api-key'] ?? headers['Api-Key']).toBe(mockedConfig.apiKey);
  expect(headers['content-type'] ?? headers['Content-Type']).toMatch(/application\/json/);
  expect(headers.accept ?? headers.Accept).toMatch(/application\/json/);
};

describe('normalizeRecipient()', () => {
  it.each([
    ['09121234567', '09121234567'],
    ['+98 912 123 4567', '09121234567'],
    ['989121234567', '09121234567'],
    ['00989121234567', '09121234567'],
    ['۰۹۱۲۱۲۳۴۵۶۷', '09121234567'],
    ['٠٩١٢١٢٣٤٥٦٧', '09121234567'],
    ['9121234567', '9121234567'],
    ['9607123456', '9607123456'],
    ['9613123456', '9613123456'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeRecipient(input)).toBe(expected);
  });
});

describe('Faraz SMS connector', () => {
  beforeAll(() => {
    nock.disableNetConnect();
  });

  afterAll(() => {
    nock.enableNetConnect();
  });

  beforeEach(() => {
    getConfig.mockReset();
    getConfig.mockResolvedValue(mockedConfig);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    nock.cleanAll();
  });

  it('init without throwing errors', async () => {
    await expect(createConnector({ getConfig })).resolves.not.toThrow();
  });

  it('config guard requires the four basic templates', () => {
    expect(() =>
      farazSmsConfigGuard.parse({
        apiKey: 'key',
        lineNumber: '5000',
        templates: [],
      })
    ).toThrow();
  });

  it('config guard rejects an empty apiKey', () => {
    expect(() =>
      farazSmsConfigGuard.parse({
        ...mockedConfig,
        apiKey: '',
      })
    ).toThrow();
  });

  it('config guard rejects a template without patternCode or content', () => {
    expect(() =>
      farazSmsConfigGuard.parse({
        ...mockedConfig,
        templates: mockedConfig.templates.map((template) =>
          template.usageType === TemplateType.Generic
            ? { usageType: TemplateType.Generic }
            : template
        ),
      })
    ).toThrow();
  });

  describe('sendMessage()', () => {
    it('should send a pattern OTP with the Api-Key header', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(baseUrl)
        .post(patternUrl.pathname, {
          code: 'signin-pattern',
          recipient: '09121234567',
          attributes: { code: '1234' },
          line_number: mockedConfig.lineNumber,
          number_format: 'english',
        })
        .reply(function (_uri, _body) {
          expectApiKeyHeader(this.req.headers);
          return [200, successResponse];
        });

      await expect(
        sendMessage({
          to: '+98 912 123 4567',
          type: TemplateType.SignIn,
          payload: { code: '1234' },
        })
      ).resolves.toMatchObject({ status: 'success' });
      expect(scope.isDone()).toBe(true);
    });

    it('should use a custom codeVariable for pattern attributes', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(baseUrl)
        .post(patternUrl.pathname, {
          code: 'forgot-pattern',
          recipient: '09121234567',
          attributes: { otp: '654321' },
          line_number: mockedConfig.lineNumber,
          number_format: 'english',
        })
        .reply(200, successResponse);

      await sendMessage({
        to: '09121234567',
        type: TemplateType.ForgotPassword,
        payload: { code: '654321' },
      });
      expect(scope.isDone()).toBe(true);
    });

    it('should send a simple SMS when no pattern code is configured', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(baseUrl)
        .post(simpleUrl.pathname, {
          text: 'Your verification code is 1234.',
          recipients: ['09121234567'],
          line_number: mockedConfig.lineNumber,
          number_format: 'english',
        })
        .reply(function (_uri, _body) {
          expectApiKeyHeader(this.req.headers);
          return [200, { ...successResponse, data: { ...successResponse.data, type: 'simple' } }];
        });

      await expect(
        sendMessage({
          to: '09121234567',
          type: TemplateType.Generic,
          payload: { code: '1234' },
        })
      ).resolves.toMatchObject({ status: 'success' });
      expect(scope.isDone()).toBe(true);
    });

    it('should fall back to the Generic template', async () => {
      const sendMessage = await createSendMessage();
      const scope = nock(baseUrl).post(simpleUrl.pathname).reply(200, successResponse);

      await sendMessage({
        to: '09121234567',
        type: TemplateType.MfaVerification,
        payload: { code: '1234' },
      });
      expect(scope.isDone()).toBe(true);
    });

    it('should throw TemplateNotFound when no matching template exists', async () => {
      vi.spyOn(connectorKit, 'getConfigTemplateByType').mockReturnValue(
        // eslint-disable-next-line unicorn/no-useless-undefined
        undefined
      );
      const sendMessage = await createSendMessage();

      await expect(
        sendMessage({
          to: '09121234567',
          type: TemplateType.Generic,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.TemplateNotFound });
    });

    it.each(['9121234567', '9607123456', '9613123456'])(
      'should reject non-Iranian or incomplete recipient %s',
      async (to) => {
        const sendMessage = await createSendMessage();

        await expect(
          sendMessage({
            to,
            type: TemplateType.SignIn,
            payload: { code: '1234' },
          })
        ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidRequestParameters });
      }
    );

    it('should throw InvalidConfig when credentials are missing', async () => {
      const sendMessage = await createSendMessage();

      await expect(
        sendMessage(
          { to: '09121234567', type: TemplateType.Generic, payload: { code: '1234' } },
          { templates: mockedConfig.templates }
        )
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidConfig });
    });

    it('should throw InvalidConfig when lineNumber is missing', async () => {
      const sendMessage = await createSendMessage();

      await expect(
        sendMessage(
          { to: '09121234567', type: TemplateType.Generic, payload: { code: '1234' } },
          { apiKey: mockedConfig.apiKey, templates: mockedConfig.templates }
        )
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidConfig });
    });

    it('should throw a ConnectorError on HTTP 401', async () => {
      const sendMessage = await createSendMessage();
      nock(baseUrl).post(patternUrl.pathname).reply(401, {
        status: 'error',
        data: null,
        message: 'Unauthorized',
      });

      const error = await sendMessage({
        to: '09121234567',
        type: TemplateType.SignIn,
        payload: { code: '1234' },
      }).catch((error_: unknown) => error_);

      expect(error).toBeInstanceOf(ConnectorError);
      expect(error).toMatchObject({
        code: ConnectorErrorCodes.General,
        data: { status: 401, errorDescription: 'Unauthorized' },
      });
    });

    it('should throw a ConnectorError when the API returns status error', async () => {
      const sendMessage = await createSendMessage();
      nock(baseUrl).post(simpleUrl.pathname).reply(200, {
        status: 'error',
        message: 'Insufficient credit',
        data: null,
      });

      await expect(
        sendMessage({
          to: '09121234567',
          type: TemplateType.Generic,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject({
        code: ConnectorErrorCodes.General,
        data: { errorDescription: 'Insufficient credit' },
      });
    });

    it('should throw RateLimitExceeded on HTTP 429', async () => {
      const sendMessage = await createSendMessage();
      nock(baseUrl).post(simpleUrl.pathname).reply(429, {
        status: 'error',
        message: 'Too many requests',
        data: null,
      });

      await expect(
        sendMessage({
          to: '09121234567',
          type: TemplateType.Generic,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.RateLimitExceeded });
    });

    it('should throw InvalidResponse on a non-JSON error body', async () => {
      const sendMessage = await createSendMessage();
      nock(baseUrl).post(simpleUrl.pathname).reply(502, 'bad gateway');

      await expect(
        sendMessage({
          to: '09121234567',
          type: TemplateType.Generic,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidResponse });
    });

    it('should wrap network errors in a ConnectorError', async () => {
      const sendMessage = await createSendMessage();
      nock(baseUrl).post(simpleUrl.pathname).replyWithError('socket hang up');

      await expect(
        sendMessage({
          to: '09121234567',
          type: TemplateType.Generic,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.General });
    });
  });
});
