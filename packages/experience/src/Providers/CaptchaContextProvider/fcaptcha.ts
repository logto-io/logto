import { trySafe } from '@silverhand/essentials';

export class FCaptchaSession {
  private readonly lifetime = new AbortController();
  private session = this.initialize();
  private pending?: AbortController;

  constructor(
    private readonly siteKey: string,
    private readonly endpoint: string
  ) {}

  async execute() {
    this.pending?.abort();
    const attempt = new AbortController();
    this.pending = attempt;

    if (!(await this.session)) {
      this.ensureActive(attempt);
      this.session = this.initialize();
    }

    const session = await this.session;
    this.ensureActive(attempt);

    if (!session) {
      throw new Error('FCaptcha failed to initialize');
    }

    // The SDK resets the challenge after each execute(), but destroy() may leave it pending.
    const result = await Promise.race([
      session.execute('interaction'),
      new Promise<never>((_resolve, reject) => {
        attempt.signal.addEventListener(
          'abort',
          () => {
            reject(new DOMException('FCaptcha cancelled', 'AbortError'));
          },
          { once: true }
        );
      }),
    ]);
    this.ensureActive(attempt);

    if (!result.success || typeof result.token !== 'string' || !result.token) {
      throw new Error('FCaptcha verification failed');
    }

    return result.token;
  }

  destroy() {
    this.lifetime.abort();
    this.pending?.abort();
  }

  private ensureActive(attempt: AbortController) {
    if (attempt.signal.aborted || this.lifetime.signal.aborted) {
      throw new DOMException('FCaptcha cancelled', 'AbortError');
    }
  }

  private async initialize() {
    return trySafe(async () => {
      const { default: sdk } = await import('@webdecoy/fcaptcha-client');
      const { signal } = this.lifetime;
      if (signal.aborted) {
        return;
      }

      const session = sdk.invisible({
        siteKey: this.siteKey,
        serverUrl: this.endpoint.replace(/\/+$/, ''),
        autoScore: false,
      });
      signal.addEventListener(
        'abort',
        () => {
          session.destroy();
        },
        { once: true }
      );
      return session;
    });
  }
}
