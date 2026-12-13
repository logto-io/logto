import { TemplateType } from '@logto/connector-kit';

import { mockedConfigWithAllRequiredTemplates, mockGenericI18nEmailTemplate } from './mock.js';

const getConfig = vi.fn().mockResolvedValue(mockedConfigWithAllRequiredTemplates);
const getConfigWithSingaporeRegion = vi.fn().mockResolvedValue({
  ...mockedConfigWithAllRequiredTemplates,
  regionId: 'ap-southeast-1',
});

const singleSendMail = vi.fn(() => ({
  body: JSON.stringify({ EnvId: 'env-id', RequestId: 'request-id' }),
  statusCode: 200,
}));

const getI18nEmailTemplate = vi.fn().mockResolvedValue(mockGenericI18nEmailTemplate);

vi.mock('./single-send-mail.js', () => ({
  singleSendMail,
}));

const { default: createConnector } = await import('./index.js');

describe('sendMessage()', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should call singleSendMail() with correct template and content', async () => {
    const connector = await createConnector({ getConfig });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.SignIn,
      payload: { code: '1234' },
    });
    expect(singleSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        HtmlBody: 'Your sign-in code is 1234, 1234 is your code',
        Subject: 'Sign-in code 1234',
      }),
      expect.anything()
    );
  });

  it('should call singleSendMail() with configured region', async () => {
    const connector = await createConnector({ getConfig: getConfigWithSingaporeRegion });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.SignIn,
      payload: { code: '1234' },
    });
    expect(singleSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        RegionId: 'ap-southeast-1',
      }),
      expect.anything()
    );
  });

  it('should call singleSendMail() with correct template and content (2)', async () => {
    const connector = await createConnector({ getConfig });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.OrganizationInvitation,
      payload: { code: '1234', link: 'https://example.com' },
    });
    expect(singleSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        HtmlBody: 'Your link is https://example.com',
        Subject: 'Organization invitation',
      }),
      expect.anything()
    );
  });

  it('should call singleSendMail() with custom template', async () => {
    const toEmail = 'to@email.com';
    const connector = await createConnector({ getConfig, getI18nEmailTemplate });
    await connector.sendMessage({
      to: toEmail,
      type: TemplateType.Generic,
      payload: { code: '1234', applicationName: 'bar' },
    });
    expect(singleSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        HtmlBody: 'Verification code is 1234',
        Subject: 'Generic email',
        FromAlias: 'Foo bar',
      }),
      expect.anything()
    );
  });

  it('should send the rendered reply-to address of the custom template', async () => {
    const connector = await createConnector({
      getConfig,
      getI18nEmailTemplate: vi.fn().mockResolvedValue({
        ...mockGenericI18nEmailTemplate,
        replyTo: 'support-{{applicationName}}@example.com',
      }),
    });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.Generic,
      payload: { code: '1234', applicationName: 'bar' },
    });
    expect(singleSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        ReplyToAddress: 'true',
        ReplyAddress: 'support-bar@example.com',
      }),
      expect.anything()
    );
  });

  it('should not send a reply-to address when the template renders to an invalid one', async () => {
    const connector = await createConnector({ getConfig, getI18nEmailTemplate });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.Generic,
      payload: { code: '1234', applicationName: 'bar' },
    });
    const [parameters] = singleSendMail.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(parameters).toEqual(expect.objectContaining({ ReplyToAddress: 'false' }));
    expect(parameters).not.toHaveProperty('ReplyAddress');
  });

  it('should not send a reply-to address containing characters Aliyun does not accept', async () => {
    const connector = await createConnector({
      getConfig,
      getI18nEmailTemplate: vi.fn().mockResolvedValue({
        ...mockGenericI18nEmailTemplate,
        replyTo: 'support+app@example.com',
      }),
    });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.Generic,
      payload: { code: '1234', applicationName: 'bar' },
    });
    const [parameters] = singleSendMail.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(parameters).toEqual(expect.objectContaining({ ReplyToAddress: 'false' }));
    expect(parameters).not.toHaveProperty('ReplyAddress');
  });

  it('should fall back to the configured fromAlias when sendFrom renders to empty or whitespace', async () => {
    const connector = await createConnector({
      getConfig: vi.fn().mockResolvedValue({
        ...mockedConfigWithAllRequiredTemplates,
        fromAlias: 'Default Alias',
      }),
      getI18nEmailTemplate: vi.fn().mockResolvedValue({
        ...mockGenericI18nEmailTemplate,
        sendFrom: '  {{application.name}}  ',
      }),
    });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.Generic,
      payload: { code: '1234', application: {} },
    });
    expect(singleSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        FromAlias: 'Default Alias',
      }),
      expect.anything()
    );
  });

  it('should send a text/plain i18n email template as TextBody', async () => {
    const connector = await createConnector({
      getConfig,
      getI18nEmailTemplate: vi
        .fn()
        .mockResolvedValue({ ...mockGenericI18nEmailTemplate, contentType: 'text/plain' }),
    });
    await connector.sendMessage({
      to: 'to@email.com',
      type: TemplateType.Generic,
      payload: { code: '1234', applicationName: 'bar' },
    });
    const [parameters] = singleSendMail.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(parameters).toHaveProperty('TextBody', expect.any(String));
    expect(parameters).not.toHaveProperty('HtmlBody');
  });
});
