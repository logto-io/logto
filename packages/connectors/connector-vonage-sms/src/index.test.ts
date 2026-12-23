import nock from 'nock';

import { TemplateType } from '@logto/connector-kit';

import createConnector from './index.js';
import { mockedConfig } from './mock.js';

const getConfig = vi.fn().mockResolvedValue(mockedConfig);

/** Send a message with the given template content and return the request body. */
const sendAndGetBody = async (content: string): Promise<unknown> => {
  const onRequest = vi.fn();
  nock('https://rest.nexmo.com')
    .post('/sms/json', (body) => {
      onRequest(body);
      return true;
    })
    .reply(200, { 'message-count': '1', messages: [{ status: '0' }] });

  const { sendMessage } = await createConnector({ getConfig });
  await sendMessage(
    { to: '13800138000', type: TemplateType.SignIn, payload: { code: '1234' } },
    { ...mockedConfig, templates: mockedConfig.templates.map((item) => ({ ...item, content })) }
  );

  expect(onRequest).toHaveBeenCalledTimes(1);
  return onRequest.mock.calls[0]?.[0];
};

describe('Vonage SMS connector', () => {
  beforeAll(() => {
    nock.disableNetConnect();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  afterAll(() => {
    nock.enableNetConnect();
  });

  it('init without throwing errors', async () => {
    await expect(createConnector({ getConfig })).resolves.not.toThrow();
  });

  it.each(['Your code is {{code}}.', 'Dein Code für [Größe] ~ 5 €: {{code}}\n'])(
    'should use the default encoding for GSM-7 text: %s',
    async (content) => {
      const body = await sendAndGetBody(content);

      expect(body).toMatchObject({ text: content.replace('{{code}}', '1234') });
      expect(body).not.toHaveProperty('type');
    }
  );

  it.each(['您的验证码是 {{code}}', 'رمز التحقق الخاص بك هو {{code}}', 'Tu código es {{code}}'])(
    'should request unicode for text outside GSM-7: %s',
    async (content) => {
      await expect(sendAndGetBody(content)).resolves.toMatchObject({
        text: content.replace('{{code}}', '1234'),
        type: 'unicode',
      });
    }
  );
});
