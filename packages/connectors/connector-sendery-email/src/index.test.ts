import nock from 'nock';

import {
  ConnectorConfigFormItemType,
  ConnectorErrorCodes,
  ConnectorType,
  TemplateType,
} from '@logto/connector-kit';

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

  it('offers one optional language list for all templates', () => {
    expect(defaultMetadata.formItems).toContainEqual(
      expect.objectContaining({
        key: 'supportedLocales',
        type: ConnectorConfigFormItemType.Text,
        required: false,
      })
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

  it('sends flat template variables for a localized verification email', async () => {
    getConfig.mockResolvedValue({ ...mockedConfig, supportedLocales: 'en, fr, ja' });
    const payload = {
      code: '054321',
      locale: 'fr',
      uiLocales: 'fr en',
      application: {
        id: 'app-id',
        name: 'Example',
        branding: { logoUrl: 'https://example.com/logo' },
      },
      user: { id: 'user-id', name: 'Camille', profile: { givenName: 'Camille' } },
    };
    request()
      .post('/api/v1/emails', {
        to: recipient,
        template: 'sign-in',
        data: {
          code: '054321',
          locale: 'fr',
          uiLocales: 'fr en',
          application_name: 'Example',
          user_name: 'Camille',
        },
        locale: 'fr',
      })
      .reply(202, receipt);

    await connector.sendMessage({ ...message, payload });
  });

  it.each([
    { supportedLocales: undefined, locale: 'fr' },
    { supportedLocales: '', locale: 'fr' },
    { supportedLocales: '  ', locale: 'fr' },
    { supportedLocales: 'en, fr', locale: undefined },
    { supportedLocales: 'en, fr', locale: '' },
    { supportedLocales: 'en, fr', locale: 'fr-CA' },
    { supportedLocales: 'en, fr-CA', locale: 'fr' },
  ])(
    'uses the template default for $locale with list "$supportedLocales"',
    async ({ supportedLocales, locale }) => {
      getConfig.mockResolvedValue({ ...mockedConfig, supportedLocales });
      const payload = { ...message.payload, ...(locale !== undefined && { locale }) };
      request()
        .post('/api/v1/emails', { to: recipient, template: 'sign-in', data: payload })
        .reply(202, receipt);

      await connector.sendMessage({ ...message, payload });
    }
  );

  it('matches complete language tags case-insensitively across templates', async () => {
    const payload = { ...message.payload, locale: 'zh-Hant-TW' };
    request()
      .post('/api/v1/emails', {
        to: recipient,
        template: 'verification',
        data: payload,
        locale: payload.locale,
      })
      .reply(202, receipt);

    await connector.sendMessage(
      { ...message, type: TemplateType.MfaVerification, payload },
      { ...mockedConfig, supportedLocales: 'sw, ZH-hant-tw , ar' }
    );
  });

  it('preserves explicit scalar variables and omits unsupported context', async () => {
    const payload = {
      ...message.payload,
      application: { name: 'Example' },
      application_name: 'Custom name',
      attempts: 0,
      verified: false,
      nickname: null,
      metadata: { source: 'web' },
      roles: ['member'],
    };
    request()
      .post('/api/v1/emails', {
        to: recipient,
        template: 'sign-in',
        data: {
          code: '123456',
          application_name: 'Custom name',
          attempts: 0,
          verified: false,
          nickname: null,
        },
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

  it.each([
    { scenario: 'without context', context: {}, names: {} },
    {
      scenario: 'without an inviter',
      context: { organization: { id: 'org-id', name: 'Example', branding: {} } },
      names: { organization_name: 'Example' },
    },
    {
      scenario: 'with an inviter',
      context: {
        organization: { id: 'org-id', name: 'Example', branding: {} },
        inviter: { id: 'inviter-id', name: 'Sam', profile: { givenName: 'Sam' } },
      },
      names: { organization_name: 'Example', inviter_name: 'Sam' },
    },
  ])('sends an invitation link $scenario', async ({ context, names }) => {
    const link = 'https://example.com/invitations/accept';
    const config = {
      ...mockedConfig,
      templates: [
        ...mockedConfig.templates,
        { usageType: TemplateType.OrganizationInvitation, template: 'invitation' },
      ],
    };
    request()
      .post('/api/v1/emails', { to: recipient, template: 'invitation', data: { link, ...names } })
      .reply(202, receipt);

    await connector.sendMessage(
      { to: recipient, type: TemplateType.OrganizationInvitation, payload: { link, ...context } },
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
    { ...mockedConfig, supportedLocales: 123 },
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

  it.each([401, 403])('reports HTTP %i as a project credential error', async (statusCode) => {
    request().post('/api/v1/emails').reply(statusCode, { message: 'private-response-content' });

    const result = connector.sendMessage(message);
    await expect(result).rejects.toMatchObject({
      code: ConnectorErrorCodes.General,
      data: {
        statusCode,
        errorDescription: 'Sendery rejected the API key or project permissions.',
      },
    });
    await expect(result).rejects.not.toThrow('private-response-content');
  });

  it.each([
    ['email_capacity_exceeded', ConnectorErrorCodes.UsageLimitExceeded],
    ['rate_limited', ConnectorErrorCodes.RateLimitExceeded],
    ['unknown', ConnectorErrorCodes.RateLimitExceeded],
  ])('maps HTTP 429 with code %s without exposing the response', async (code, expected) => {
    request().post('/api/v1/emails').reply(429, { code, message: 'private-response-content' });

    const result = connector.sendMessage(message);
    await expect(result).rejects.toMatchObject({ code: expected });
    await expect(result).rejects.not.toThrow('private-response-content');
  });

  it('treats a non-JSON 429 as a rate limit', async () => {
    request().post('/api/v1/emails').reply(429, 'email_capacity_exceeded');

    await expect(connector.sendMessage(message)).rejects.toMatchObject({
      code: ConnectorErrorCodes.RateLimitExceeded,
    });
  });

  it.each([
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
