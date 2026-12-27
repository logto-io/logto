import nock from 'nock';

import { ConnectorErrorCodes, ConnectorType, TemplateType } from '@logto/connector-kit';

import { defaultMetadata } from './constant.js';
import createConnector from './index.js';
import type { SenderyEmailConfig } from './types.js';

const mockedConfig: SenderyEmailConfig = {
  apiKey: 'test-project-api-key',
  templates: [
    { usageType: TemplateType.SignIn, template: 'sign-in' },
    { usageType: TemplateType.Register, template: 'register' },
    { usageType: TemplateType.ForgotPassword, template: 'forgot-password' },
    { usageType: TemplateType.Generic, template: 'verification' },
  ],
};
const getConfig = vi.fn();
const connector = await createConnector({ getConfig });
const recipient = 'user@example.com';
const message = {
  to: recipient,
  type: TemplateType.SignIn,
  payload: { code: '123456' },
};
const receipt = { id: 'email-id', status: 'queued' };

const request = (apiKey = mockedConfig.apiKey) =>
  nock('https://sendery.co')
    .matchHeader('authorization', `Bearer ${apiKey}`)
    .matchHeader('accept', 'application/json')
    .matchHeader(
      'idempotency-key',
      /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i
    );

describe('Sendery email connector', () => {
  beforeAll(() => {
    nock.disableNetConnect();
  });

  afterAll(() => {
    nock.enableNetConnect();
  });

  beforeEach(() => {
    getConfig.mockReset().mockResolvedValue(mockedConfig);
  });

  afterEach(() => {
    const pending = nock.pendingMocks();
    nock.cleanAll();
    expect(pending).toEqual([]);
  });

  it('exposes an email connector with a confidential API key field', () => {
    expect(connector.type).toBe(ConnectorType.Email);
    expect(defaultMetadata.formItems).toContainEqual(
      expect.objectContaining({ key: 'apiKey', isConfidential: true })
    );
  });

  it.each(mockedConfig.templates)('sends the $usageType template and payload', async (template) => {
    request()
      .post('/api/v1/emails', {
        to: recipient,
        template: template.template,
        data: message.payload,
      })
      .reply(202, receipt);

    await expect(connector.sendMessage({ ...message, type: template.usageType })).resolves.toEqual(
      receipt
    );
    expect(getConfig).toHaveBeenCalledWith(defaultMetadata.id);
  });

  it('uses an unsaved configuration when testing the connector', async () => {
    const config = { ...mockedConfig, apiKey: 'unsaved-api-key' };
    request(config.apiKey).post('/api/v1/emails').reply(202, receipt);

    await connector.sendMessage(message, config);
    expect(getConfig).not.toHaveBeenCalled();
  });

  it('passes locale and additional variables to Sendery', async () => {
    const payload = { code: '654321', locale: 'fr', application: 'Example' };
    request()
      .post('/api/v1/emails', {
        to: recipient,
        template: 'sign-in',
        data: payload,
        locale: 'fr',
      })
      .reply(202, receipt);

    await connector.sendMessage({ ...message, payload });
  });

  it('uses Generic for an unmapped verification flow', async () => {
    request()
      .post('/api/v1/emails', {
        to: recipient,
        template: 'verification',
        data: message.payload,
      })
      .reply(202, receipt);

    await connector.sendMessage({ ...message, type: TemplateType.MfaVerification });
  });

  it('sends invitation links with the configured invitation template', async () => {
    const payload = { link: 'https://example.com/invitations/accept' };
    const config = {
      ...mockedConfig,
      templates: [
        ...mockedConfig.templates,
        { usageType: TemplateType.OrganizationInvitation, template: 'invitation' },
      ],
    };
    request()
      .post('/api/v1/emails', { to: recipient, template: 'invitation', data: payload })
      .reply(202, receipt);

    await connector.sendMessage(
      { to: recipient, type: TemplateType.OrganizationInvitation, payload },
      config
    );
  });

  it('rejects invitations without a dedicated template', async () => {
    await expect(
      connector.sendMessage({ ...message, type: TemplateType.OrganizationInvitation })
    ).rejects.toMatchObject({ code: ConnectorErrorCodes.TemplateNotFound });
  });

  it.each([
    {},
    { ...mockedConfig, apiKey: '' },
    { ...mockedConfig, apiKey: '   ' },
    { ...mockedConfig, templates: [] },
    { ...mockedConfig, templates: mockedConfig.templates.slice(1) },
    {
      ...mockedConfig,
      templates: [...mockedConfig.templates, { usageType: TemplateType.BindMfa, template: '' }],
    },
  ])('rejects invalid configuration before making a request: %j', async (config) => {
    await expect(connector.sendMessage(message, config)).rejects.toMatchObject({
      code: ConnectorErrorCodes.InvalidConfig,
    });
  });

  it.each([
    [401, ConnectorErrorCodes.AuthorizationFailed],
    [403, ConnectorErrorCodes.AuthorizationFailed],
    [429, ConnectorErrorCodes.RateLimitExceeded],
    [422, ConnectorErrorCodes.General],
    [500, ConnectorErrorCodes.General],
  ])('reports HTTP %i without exposing response contents', async (statusCode, code) => {
    request().post('/api/v1/emails').reply(statusCode, { message: 'private-response-content' });

    const result = connector.sendMessage(message);
    await expect(result).rejects.toMatchObject({ code });
    await expect(result).rejects.not.toThrow('private-response-content');
  });

  it('does not retry a rejected request', async () => {
    request().post('/api/v1/emails').reply(500, {});
    request().post('/api/v1/emails').optionally().reply(202, receipt);

    await expect(connector.sendMessage(message)).rejects.toMatchObject({
      code: ConnectorErrorCodes.General,
      data: { statusCode: 500 },
    });
  });

  it.each([{}, { id: 'email-id' }, { status: 'queued' }, { id: '', status: 'queued' }])(
    'rejects a malformed success response: %j',
    async (body) => {
      request().post('/api/v1/emails').reply(202, body);

      await expect(connector.sendMessage(message)).rejects.toMatchObject({
        code: ConnectorErrorCodes.InvalidResponse,
      });
    }
  );

  it('rejects a non-JSON response', async () => {
    request().post('/api/v1/emails').reply(202, 'not-json');

    await expect(connector.sendMessage(message)).rejects.toMatchObject({
      code: ConnectorErrorCodes.InvalidResponse,
    });
  });

  it('wraps a network failure without exposing request details', async () => {
    request().post('/api/v1/emails').replyWithError('private-request-details');

    const result = connector.sendMessage(message);
    await expect(result).rejects.toMatchObject({ code: ConnectorErrorCodes.General });
    await expect(result).rejects.not.toThrow('private-request-details');
  });

  it('times out a stalled request', async () => {
    request().post('/api/v1/emails').delayConnection(6000).reply(202, receipt);

    await expect(connector.sendMessage(message)).rejects.toMatchObject({
      code: ConnectorErrorCodes.General,
    });
  }, 10_000);
});
