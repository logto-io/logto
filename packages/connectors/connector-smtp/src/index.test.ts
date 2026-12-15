import { type EmailTemplateDetails, TemplateType } from '@logto/connector-kit';
import type { Transporter } from 'nodemailer';
import nodemailer from 'nodemailer';

import createConnector from './index.js';
import {
  mockedConfig,
  mockedOauth2AuthWithKey,
  mockedOauth2AuthWithToken,
  mockedTlsOptionsWithTls,
  mockedTlsOptionsWithoutTls,
  mockedConnectionOptionsValid,
  mockedConnectionOptionsInvalid,
  mockedDebuggingOptions,
  mockedSecurityOptions,
} from './mock.js';
import { smtpConfigGuard } from './types.js';

const getConfig = vi.fn().mockResolvedValue(mockedConfig);
// eslint-disable-next-line unicorn/no-useless-undefined
const getI18nEmailTemplate = vi.fn().mockResolvedValue(undefined);

const sendMail = vi.fn();

// @ts-expect-error for testing
vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail } as Transporter);

describe('SMTP connector', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('init without throwing errors', async () => {
    await expect(createConnector({ getConfig, getI18nEmailTemplate })).resolves.not.toThrow();
  });

  it.each([{}, { auth: {} }])('sends invitations without credentials: %j', async (options) => {
    const { auth, ...config } = mockedConfig;
    getConfig.mockResolvedValueOnce({ ...config, ...options });
    const connector = await createConnector({ getConfig, getI18nEmailTemplate });

    await connector.sendMessage({
      to: 'invitee@example.com',
      type: TemplateType.OrganizationInvitation,
      payload: { link: 'https://example.com' },
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      smtpConfigGuard.parse({ ...config, ...options })
    );
    expect(sendMail).toHaveBeenCalledOnce();
  });

  it('should send mail with proper options', async () => {
    const connector = await createConnector({ getConfig, getI18nEmailTemplate });
    await connector.sendMessage({
      to: 'foo',
      type: TemplateType.Register,
      payload: { code: '123456' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '<notice@test.smtp>',
      subject: 'Logto register with SMTP',
      text: 'This is for register purposes only. Your verification code is 123456.',
      to: 'foo',
    });
  });

  it('should send mail with proper data', async () => {
    const connector = await createConnector({ getConfig, getI18nEmailTemplate });
    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: { code: '234567' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '<notice@test.smtp>',
      subject: 'Logto sign-in with SMTP 234567',
      text: 'This is for sign-in purposes only. Your verification code is 234567.',
      to: 'bar',
    });
  });

  it('should send mail with proper data (2)', async () => {
    const connector = await createConnector({ getConfig, getI18nEmailTemplate });
    await connector.sendMessage({
      to: 'baz',
      type: TemplateType.OrganizationInvitation,
      payload: { code: '345678', link: 'https://example.com' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '<notice@test.smtp>',
      subject: 'Organization invitation',
      text: 'This is for organization invitation. Your link is https://example.com.',
      to: 'baz',
    });
  });

  it('should send mail with customer headers', async () => {
    const connector = await createConnector({
      getConfig: vi.fn().mockResolvedValue({
        ...mockedConfig,
        customHeaders: { 'X-Test': 'test', 'X-Test-Another': ['test1', 'test2', 'test3'] },
      }),
      getI18nEmailTemplate,
    });
    await connector.sendMessage({
      to: 'baz',
      type: TemplateType.OrganizationInvitation,
      payload: { code: '345678', link: 'https://example.com' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '<notice@test.smtp>',
      subject: 'Organization invitation',
      text: 'This is for organization invitation. Your link is https://example.com.',
      to: 'baz',
      headers: { 'X-Test': 'test', 'X-Test-Another': ['test1', 'test2', 'test3'] },
    });
  });
});

describe('Test config guard', () => {
  it('basic config', () => {
    const result = smtpConfigGuard.safeParse(mockedConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(mockedConfig));
  });

  it('config with oauth2 auth (private key needed)', () => {
    const testConfig = { ...mockedConfig, auth: mockedOauth2AuthWithKey };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(testConfig));
  });

  it('config with oauth2 auth (token needed)', () => {
    const testConfig = { ...mockedConfig, auth: mockedOauth2AuthWithToken };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(testConfig));
  });

  it('config with tls options (with additional `tls` configuration)', () => {
    const testConfig = { ...mockedConfig, ...mockedTlsOptionsWithTls };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(
      expect.objectContaining(mockedTlsOptionsWithTls)
    );
  });

  it('config with tls options (without additional `tls` configuration)', () => {
    const testConfig = { ...mockedConfig, ...mockedTlsOptionsWithoutTls };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(mockedConfig));
  });

  it('config with VALID connection options', () => {
    const testConfig = { ...mockedConfig, ...mockedConnectionOptionsValid };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(testConfig));
  });

  it('config with INVALID connection options', () => {
    const testConfig = { ...mockedConfig, ...mockedConnectionOptionsInvalid };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(mockedConfig));
  });

  it('config with login auth missing user/pass (e.g. IP-authorized SMTP relay)', () => {
    const testConfig = { ...mockedConfig, auth: { type: 'login' as const } };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(testConfig));
  });

  it('config with debugging and security options', () => {
    const testConfig = {
      ...mockedConfig,
      ...mockedDebuggingOptions,
      ...mockedSecurityOptions,
    };
    const result = smtpConfigGuard.safeParse(testConfig);
    expect(result.success && result.data).toMatchObject(expect.objectContaining(testConfig));
  });
});

describe('Test SMTP connector with custom i18n templates', () => {
  it('should send mail with custom i18n template', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom subject {{code}}',
      content: 'Your verification code is {{code}}',
      contentType: 'text/plain',
      replyTo: `{{user.primaryEmail}}`,
      sendFrom: `{{application.name}} <notice@test.smtp>`,
    } satisfies EmailTemplateDetails);

    const connector = await createConnector({ getConfig, getI18nEmailTemplate });

    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: {
        code: '234567',
        user: { primaryEmail: 'test@email.com' },
        application: { name: 'Test app' },
      },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: 'Test app <notice@test.smtp>',
      subject: 'Custom subject 234567',
      text: 'Your verification code is 234567',
      to: 'bar',
      replyTo: 'test@email.com',
    });
  });

  it('should fall back to configured fromEmail and replyTo when custom template fields render empty or invalid', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom subject {{code}}',
      content: 'Your verification code is {{code}}',
      contentType: 'text/plain',
      replyTo: '{{user.primaryEmail}}',
      sendFrom: '  {{application.name}}  ',
    } satisfies EmailTemplateDetails);

    const connector = await createConnector({
      getConfig: vi.fn().mockResolvedValue({
        ...mockedConfig,
        replyTo: 'fallback@test.smtp',
      }),
      getI18nEmailTemplate,
    });

    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: {
        code: '234567',
        user: {},
        application: {},
      },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '<notice@test.smtp>',
      subject: 'Custom subject 234567',
      text: 'Your verification code is 234567',
      to: 'bar',
      replyTo: 'fallback@test.smtp',
    });
  });

  it('should combine display-name-only sendFrom with configured fromEmail', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom subject {{code}}',
      content: 'Your verification code is {{code}}',
      contentType: 'text/plain',
      sendFrom: '{{application.name}}',
    } satisfies EmailTemplateDetails);

    const connector = await createConnector({ getConfig, getI18nEmailTemplate });

    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: {
        code: '234567',
        application: { name: 'Test app' },
      },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: 'Test app <notice@test.smtp>',
      subject: 'Custom subject 234567',
      text: 'Your verification code is 234567',
      to: 'bar',
      replyTo: undefined,
    });
  });

  it('should preserve RFC 5322 comment-style sendFrom and loose addresses/lists', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom subject {{code}}',
      content: 'Your verification code is {{code}}',
      contentType: 'text/plain',
      sendFrom: 'custom@example.com (Operations)',
      replyTo: 'a@localhost, support@例え.jp',
    } satisfies EmailTemplateDetails);

    const connector = await createConnector({ getConfig, getI18nEmailTemplate });

    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: { code: '234567' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: 'Operations <custom@example.com>',
      subject: 'Custom subject 234567',
      text: 'Your verification code is 234567',
      to: 'bar',
      replyTo: 'a@localhost, support@例え.jp',
    });
  });

  it('should quote commas in formatted sendFrom display name and keep unquoted comma names in replyTo', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom subject {{code}}',
      content: 'Your verification code is {{code}}',
      contentType: 'text/plain',
      sendFrom: 'support@example.com (Billing, EU)',
      replyTo: 'Acme, Inc. <a@x.com>',
    } satisfies EmailTemplateDetails);

    const connector = await createConnector({ getConfig, getI18nEmailTemplate });

    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: { code: '234567' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '"Billing, EU" <support@example.com>',
      subject: 'Custom subject 234567',
      text: 'Your verification code is 234567',
      to: 'bar',
      replyTo: 'Acme, Inc. <a@x.com>',
    });
  });

  it('should fall back to configured fromEmail when sendFrom retains unresolved handlebars', async () => {
    getI18nEmailTemplate.mockResolvedValue({
      subject: 'Custom subject {{code}}',
      content: 'Your verification code is {{code}}',
      contentType: 'text/plain',
      sendFrom: '{{organization.name}}',
    } satisfies EmailTemplateDetails);

    const connector = await createConnector({ getConfig, getI18nEmailTemplate });

    await connector.sendMessage({
      to: 'bar',
      type: TemplateType.SignIn,
      payload: { code: '234567' },
    });

    expect(sendMail).toHaveBeenCalledWith({
      from: '<notice@test.smtp>',
      subject: 'Custom subject 234567',
      text: 'Your verification code is 234567',
      to: 'bar',
      replyTo: undefined,
    });
  });
});
