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
import { accepted, campaignId, message, messageId, mockedConfig } from './mock.js';

const origin = 'https://sms-out.didww.com';
const path = '/outbound_messages';
const authorization = Buffer.from('test-trunk:test-password').toString('base64');
const sensitive = [
  mockedConfig.username,
  mockedConfig.password,
  authorization,
  message.to,
  message.payload.code,
  'Your code:',
  'hostile text',
];
const hostileText = sensitive.join(' ');
const getConfig = vi.fn();
const { configGuard, metadata, type, sendMessage } = await createConnector({ getConfig });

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

describe('DIDWW SMS connector', () => {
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

  it('exposes valid SMS metadata, a confidential password and all template defaults', () => {
    expect(type).toBe(ConnectorType.Sms);
    expect(connectorMetadataGuard.parse(metadata)).toMatchObject({
      id: 'didww-short-message-service',
      target: 'didww',
    });
    expect(metadata.formItems).toContainEqual(
      expect.objectContaining({ key: 'password', isConfidential: true, required: true })
    );
    const templates = metadata.formItems?.find(({ key }) => key === 'templates')?.defaultValue;
    validateConfig({ ...mockedConfig, templates }, configGuard);
    for (const usageType of Object.values(TemplateType)) {
      expect(templates).toContainEqual(expect.objectContaining({ usageType }));
    }
  });

  it.each([
    { username: ' ' },
    { username: 'invalid:username' },
    { username: 'invalid\nusername' },
    { password: undefined },
    { password: '  ' },
    { source: ' ' },
    { source: 'x' },
    { source: 'Test Company' },
    { source: 'TooLongForSMS' },
    { source: '0123456789' },
    { source: '123' },
    { campaignId },
    { source: '', campaignId: 'not-a-uuid' },
    { templates: [{ usageType: TemplateType.Register, content: 'Only {{code}}' }] },
    { templates: [{ usageType: TemplateType.Generic, content: '  ' }] },
    { templates: [...mockedConfig.templates, { usageType: TemplateType.SignIn, content: ' ' }] },
    { templates: [{ usageType: hostileText, content: hostileText }] },
  ])('rejects invalid configuration before sending (case %#)', async (override) => {
    const config = { ...mockedConfig, ...override };
    const result = configGuard.safeParse(config);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain(hostileText);
    await expectSafeError(sendMessage(message, config), ConnectorErrorCodes.InvalidConfig);
  });

  it.each(['', '123', '+0123456789', '++15551234567', '15551234567x', '1234567890123456'])(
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

  it('submits a single Console test with unsaved credentials and returns only the ID', async () => {
    nock(origin)
      .matchHeader('authorization', `Basic ${authorization}`)
      .matchHeader('content-type', 'application/vnd.api+json')
      .matchHeader('accept', 'application/vnd.api+json')
      .post(path, {
        data: {
          type: 'outbound_messages',
          attributes: {
            destination: message.to,
            source: '12125551234',
            content: 'Your code: 000000',
          },
        },
      })
      .reply(201, { ...accepted, meta: hostileText });

    await expect(
      sendMessage(
        { ...message, ip: '192.0.2.1' },
        { ...mockedConfig, campaignId: ' ', source: '12125551234' }
      )
    ).resolves.toEqual({ messageId });
    expect(getConfig).not.toHaveBeenCalled();
  });

  it('uses the saved campaign and the exact UTF-8 template instead of Generic', async () => {
    getConfig.mockResolvedValue({
      ...mockedConfig,
      source: '',
      campaignId,
      templates: [
        ...mockedConfig.templates,
        { usageType: TemplateType.SignIn, content: '登录验证码：{{code}}' },
      ],
    });
    nock(origin)
      .post(path, {
        data: {
          type: 'outbound_messages',
          attributes: {
            destination: message.to,
            campaign_id: campaignId,
            content: '登录验证码：123456',
          },
        },
      })
      .reply(201, accepted);

    await expect(
      sendMessage({ to: '+' + message.to, type: TemplateType.SignIn, payload: { code: '123456' } })
    ).resolves.toEqual({ messageId });
    expect(getConfig).toHaveBeenCalledWith('didww-short-message-service');
  });

  it.each(Object.values(TemplateType))('uses Generic when needed for %s', async (usageType) => {
    nock(origin)
      .post(path, {
        data: {
          type: 'outbound_messages',
          attributes: {
            destination: message.to,
            source: mockedConfig.source,
            content: 'Your code: 000000',
          },
        },
      })
      .reply(201, accepted);
    await expect(
      sendMessage({ ...message, type: usageType, to: '00' + message.to })
    ).resolves.toEqual({ messageId });
  });

  it.each([
    [200, accepted],
    [202, accepted],
    [201, hostileText],
    [201, { data: { type: 'outbound_messages' } }],
    [201, { data: { type: 'outbound_messages', id: '   ' } }],
    [201, { data: { type: 'bulk_outbound_messages', id: messageId } }],
    [201, { ...accepted, errors: [{ detail: hostileText }] }],
  ] as const)('rejects unexpected responses (case %#)', async (status, body) => {
    nock(origin).post(path).reply(status, body);
    await expectSafeError(sendMessage(message), ConnectorErrorCodes.InvalidResponse);
  });

  it('does not follow redirects', async () => {
    nock(origin).post(path).reply(307, hostileText, { Location: '/redirect' });
    await expectSafeError(sendMessage(message), ConnectorErrorCodes.InvalidResponse);
  });

  it.each([400, 401, 403, 415, 422, 429, 500, 503])(
    'sanitizes HTTP %i without retry',
    async (status) => {
      nock(origin)
        .post(path)
        .reply(status, {
          errors: [{ code: message.payload.code, title: hostileText, detail: hostileText }],
        });
      const error = await expectSafeError(
        sendMessage(message),
        status === 429 ? ConnectorErrorCodes.RateLimitExceeded : ConnectorErrorCodes.General
      );
      expect(error).toMatchObject({ data: { status } });
    }
  );

  it('does not expose transport errors or retry them', async () => {
    nock(origin).post(path).replyWithError(hostileText);
    await expectSafeError(sendMessage(message), ConnectorErrorCodes.General);
  });

  it('reports an unknown outcome at five seconds without retrying', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const scope = nock(origin).post(path).delay(6000).reply(201, accepted);
    const requested = once(scope, 'request');
    const outcome = expectSafeError(sendMessage(message), ConnectorErrorCodes.General);

    // Wait until Got has started the request before advancing its deadline.
    await requested;
    await vi.advanceTimersByTimeAsync(4999);
    await setImmediate();
    await expect(Promise.race([outcome, 'pending'])).resolves.toBe('pending');

    await vi.advanceTimersByTimeAsync(1);
    await expect(outcome).resolves.toMatchObject({
      data: { errorDescription: 'DIDWW request timed out. Message acceptance is unknown.' },
    });
  });
});
