import { FCaptchaSession } from './fcaptcha';

type Result = { success: boolean; token?: string };

const execute = jest.fn<Promise<Result>, [string]>();
const destroy = jest.fn();
const invisible = jest.fn(() => ({ execute, destroy }));

jest.mock('@webdecoy/fcaptcha-client', () => ({ invisible }));

afterEach(() => {
  jest.clearAllMocks();
});

it('starts invisible collection without intercepting forms and executes afresh on every submit', async () => {
  const session = new FCaptchaSession('logto', 'https://captcha.example.com/base/');
  execute.mockResolvedValueOnce({ success: true, token: 'first' });
  execute.mockResolvedValueOnce({ success: true, token: 'second' });

  await expect(session.execute()).resolves.toBe('first');
  await expect(session.execute()).resolves.toBe('second');
  expect(invisible).toHaveBeenCalledWith({
    siteKey: 'logto',
    serverUrl: 'https://captcha.example.com/base',
    autoScore: false,
  });
  expect(execute).toHaveBeenCalledWith('interaction');
  session.destroy();
  expect(destroy).toHaveBeenCalledTimes(1);
});

it('retries a failed initialization on the first submission', async () => {
  invisible.mockImplementationOnce(() => {
    throw new Error('Failed to initialize');
  });
  const session = new FCaptchaSession('logto', 'https://captcha.example.com');
  execute.mockResolvedValueOnce({ success: true, token: 'fresh' });

  await expect(session.execute()).resolves.toBe('fresh');
  expect(invisible).toHaveBeenCalledTimes(2);
  expect(execute).toHaveBeenCalledTimes(1);
  session.destroy();
});

it.each([{ success: false, token: 'invalid' }, { success: true, token: '' }, { success: true }])(
  'rejects an unsuccessful or incomplete score: %j',
  async (result) => {
    const session = new FCaptchaSession('logto', 'https://captcha.example.com');
    execute.mockResolvedValueOnce(result);
    await expect(session.execute()).rejects.toThrow('FCaptcha verification failed');
    session.destroy();
  }
);

it('does not mount after navigation during SDK loading', async () => {
  const session = new FCaptchaSession('logto', 'https://captcha.example.com');
  const pending = session.execute();
  session.destroy();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(invisible).not.toHaveBeenCalled();
});

it('cancels superseded and unmounted submissions even when the SDK returns late', async () => {
  const session = new FCaptchaSession('logto', 'https://captcha.example.com');
  /* eslint-disable no-use-extend-native/no-use-extend-native -- Node supports the ES2024 Promise API. */
  const pending = Promise.withResolvers<Result>();
  const started = Promise.withResolvers<void>();
  /* eslint-enable no-use-extend-native/no-use-extend-native */
  execute.mockImplementationOnce(async () => {
    started.resolve();
    return pending.promise;
  });
  execute.mockReturnValueOnce(pending.promise);
  const first = session.execute();
  await started.promise;
  const second = session.execute();
  await expect(first).rejects.toMatchObject({ name: 'AbortError' });
  session.destroy();
  pending.resolve({ success: true, token: 'late' });
  await expect(second).rejects.toMatchObject({ name: 'AbortError' });
  expect(execute).toHaveBeenCalledTimes(2);
  expect(destroy).toHaveBeenCalledTimes(1);
});
