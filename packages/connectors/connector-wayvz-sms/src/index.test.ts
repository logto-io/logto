import nock from 'nock';
import { once } from 'node:events';
import { setImmediate } from 'node:timers/promises';

import {
  ConnectorError,
  ConnectorErrorCodes,
  connectorMetadataGuard,
  ConnectorType,
  TemplateType,
  validateConfig,
} from '@logto/connector-kit';

import createConnector from './index.js';
import { accepted, message, messageId, mockedConfig } from './mock.js';

const origin = 'https://api.wayvzgroup.com';
const path = '/v1/messages';
const sensitive = [
  mockedConfig.apiKey,
  message.to,
  message.payload.code,
  'Your code:',
  'hostile text',
];
const hostileText = sensitive.join(' ');
const getConfig = vi.fn();
const { configGuard, metadata, type, sendMessage } = await createConnector({ getConfig });

const requestBody = (text: string, to = message.to, sender = mockedConfig.sender) => ({
  messages: [{ sender, destinations: [{ to }], content: { text } }],
  options: { type: 'transactional' },
});

const expectSafeError = async (result: Promise<unknown>, code: ConnectorErrorCodes) => {
  const error: unknown = await result.catch((error_: unknown) => error_);
  expect(error).toBeInstanceOf(ConnectorError);
  expect(error).toMatchObject({ code });

  for (const value of sensitive) {
    expect(String(error)).not.toContain(value);
    expect(JSON.stringify(error)).not.toContain(value);
  }

  return error;
};

describe('WAYVZ SMS connector', () => {
  const unexpectedRequest = vi.fn();

  beforeAll(() => {
    nock.disableNetConnect();
    nock.emitter.on('no match', unexpectedRequest);
  });

  afterAll(() => {
    nock.emitter.off('no match', unexpectedRequest);
    nock.enableNetConnect();
  });

  beforeEach(() => {
    getConfig.mockReset().mockResolvedValue(mockedConfig);
    unexpectedRequest.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    nock.abortPendingRequests();
    const pending = nock.pendingMocks();
    nock.cleanAll();
    expect(pending).toEqual([]);
    expect(unexpectedRequest).not.toHaveBeenCalled();
  });

  it('exposes valid SMS metadata, a confidential API key and all template defaults', () => {
    expect(type).toBe(ConnectorType.Sms);
    expect(connectorMetadataGuard.parse(metadata)).toMatchObject({
      id: 'wayvz-short-message-service',
      target: 'wayvz-sms',
    });
    expect(metadata.formItems).toContainEqual(
      expect.objectContaining({ key: 'apiKey', isConfidential: true, required: true })
    );
    const templates = metadata.formItems?.find(({ key }) => key === 'templates')?.defaultValue;
    validateConfig({ ...mockedConfig, templates }, configGuard);
    for (const usageType of Object.values(TemplateType)) {
      expect(templates).toContainEqual(expect.objectContaining({ usageType }));
    }
  });

  it.each([
    { apiKey: undefined },
    { apiKey: '  ' },
    { apiKey: 'sk_test_with space' },
    { sender: undefined },
    { sender: ' ' },
    { sender: 'TooLongSender' },
    { sender: '1234567890123456' },
    { sender: 'Brand\u00E9' },
    { templates: [{ usageType: TemplateType.Register, content: 'Only {{code}}' }] },
    { templates: [{ usageType: TemplateType.Generic, content: '  ' }] },
    { templates: [...mockedConfig.templates, { usageType: TemplateType.SignIn, content: ' ' }] },
    { templates: [{ usageType: hostileText, content: hostileText }] },
  ])('rejects invalid configuration before sending (case %#)', async (override) => {
    const config = { ...mockedConfig, ...override };
    const result = configGuard.safeParse(config);
    expect(result.success).toBe(false);
    await expectSafeError(sendMessage(message, config), ConnectorErrorCodes.InvalidConfig);
  });

  it.each(['', '123', '+0123456789', '++9613123456', '9613123456x', '1234567890123456'])(
    'rejects malformed destinations (case %#)',
    async (to) => {
      await expectSafeError(
        sendMessage({ ...message, to }),
        ConnectorErrorCodes.InvalidRequestParameters
      );
    }
  );

  it('rejects content that becomes blank after rendering', async () => {
    await expectSafeError(
      sendMessage(
        { ...message, payload: { code: ' ' } },
        { ...mockedConfig, templates: [{ usageType: TemplateType.Generic, content: '{{code}}' }] }
      ),
      ConnectorErrorCodes.InvalidConfig
    );
  });

  it('sends a Console test with unsaved settings and returns the message ID', async () => {
    nock(origin)
      .matchHeader('authorization', `Bearer ${mockedConfig.apiKey}`)
      .matchHeader('content-type', /^application\/json/)
      .matchHeader('accept', 'application/json')
      .post(path, requestBody('Your code: 000000', message.to, '12125551234'))
      .reply(202, accepted);

    await expect(
      sendMessage({ ...message, ip: '192.0.2.1' }, { ...mockedConfig, sender: ' +12125551234 ' })
    ).resolves.toEqual({ messageId });
    expect(getConfig).not.toHaveBeenCalled();
  });

  it('uses the saved config and the exact UTF-8 template instead of Generic', async () => {
    getConfig.mockResolvedValue({
      ...mockedConfig,
      templates: [
        ...mockedConfig.templates,
        {
          usageType: TemplateType.SignIn,
          content: '\u0631\u0645\u0632 \u0627\u0644\u062F\u062E\u0648\u0644: {{code}}',
        },
      ],
    });
    nock(origin)
      .post(path, requestBody('\u0631\u0645\u0632 \u0627\u0644\u062F\u062E\u0648\u0644: 123456'))
      .reply(202, accepted);

    await expect(
      sendMessage({ to: '+' + message.to, type: TemplateType.SignIn, payload: { code: '123456' } })
    ).resolves.toEqual({ messageId });
    expect(getConfig).toHaveBeenCalledWith('wayvz-short-message-service');
  });

  it.each(Object.values(TemplateType))('uses Generic when needed for %s', async (usageType) => {
    nock(origin).post(path, requestBody('Your code: 000000')).reply(202, accepted);
    await expect(
      sendMessage({ ...message, type: usageType, to: '00' + message.to })
    ).resolves.toEqual({ messageId });
  });

  it('reports a message rejected by WAYVZ', async () => {
    nock(origin)
      .post(path)
      .reply(202, {
        messages: [
          {
            messageId,
            to: message.to,
            status: {
              groupName: 'REJECTED',
              name: 'REJECTED_DESTINATION',
              description: hostileText,
            },
            error: { code: 'REJECTED_DESTINATION', description: hostileText },
          },
        ],
      });
    const error = await expectSafeError(sendMessage(message), ConnectorErrorCodes.General);
    expect(error).toMatchObject({ data: { reason: 'REJECTED_DESTINATION' } });
  });

  it.each([
    [204, ''],
    [202, hostileText],
    [202, { messages: [] }],
    [202, { messages: [{ to: message.to }] }],
    [202, { messages: [{ messageId: '   ' }] }],
    [202, { messages: [accepted.messages[0], accepted.messages[0]] }],
  ] as const)('rejects unexpected responses (case %#)', async (status, body) => {
    nock(origin).post(path).reply(status, body);
    await expectSafeError(sendMessage(message), ConnectorErrorCodes.InvalidResponse);
  });

  it('does not follow redirects', async () => {
    nock(origin).post(path).reply(307, hostileText, { Location: '/redirect' });
    await expectSafeError(sendMessage(message), ConnectorErrorCodes.InvalidResponse);
  });

  it.each([400, 401, 402, 403, 422, 429, 500, 503])(
    'keeps only the WAYVZ code and request ID for HTTP %i, without retry',
    async (status) => {
      nock(origin)
        .post(path)
        .reply(status, {
          error: { code: 'SOME_CODE', message: hostileText, requestId: 'req_123' },
        });
      const error = await expectSafeError(
        sendMessage(message),
        status === 429 ? ConnectorErrorCodes.RateLimitExceeded : ConnectorErrorCodes.General
      );
      expect(error).toMatchObject({ data: { status, code: 'SOME_CODE', requestId: 'req_123' } });
    }
  );

  it('drops an error code that does not look like a code', async () => {
    nock(origin)
      .post(path)
      .reply(400, { error: { code: hostileText, requestId: hostileText } });
    const error = await expectSafeError(sendMessage(message), ConnectorErrorCodes.General);
    expect(error).toMatchObject({ data: { status: 400 } });
    expect(error).not.toHaveProperty('data.code');
    expect(error).not.toHaveProperty('data.requestId');
  });

  it('does not expose transport errors or retry them', async () => {
    nock(origin).post(path).replyWithError(hostileText);
    await expectSafeError(sendMessage(message), ConnectorErrorCodes.General);
  });

  it('reports an unknown outcome at ten seconds without retrying', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const scope = nock(origin).post(path).delay(11_000).reply(202, accepted);
    const requested = once(scope, 'request');
    const outcome = expectSafeError(sendMessage(message), ConnectorErrorCodes.General);

    // Wait until Got has started the request before advancing its deadline.
    await requested;
    await vi.advanceTimersByTimeAsync(9999);
    await setImmediate();
    await expect(Promise.race([outcome, 'pending'])).resolves.toBe('pending');

    await vi.advanceTimersByTimeAsync(1);
    await expect(outcome).resolves.toMatchObject({
      data: { errorDescription: 'WAYVZ request timed out. Message acceptance is unknown.' },
    });
  });
});
