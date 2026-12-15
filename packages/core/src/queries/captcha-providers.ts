import {
  CaptchaType,
  type CaptchaProvider,
  CaptchaProviders,
  type CaptchaProviderKeys,
  type CreateCaptchaProvider,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { type CommonQueryMethods } from '@silverhand/slonik';

import { EnvSet } from '#src/env-set/index.js';

import { type WellKnownCache } from '../caches/well-known.js';
import SchemaQueries from '../utils/SchemaQueries.js';

export class CaptchaProviderQueries extends SchemaQueries<
  CaptchaProviderKeys,
  CreateCaptchaProvider,
  CaptchaProvider
> {
  /** Cache the public endpoint and its CSP requirements together when switching providers. */
  public readonly findCaptchaCsp = this.wellKnownCache.memoize(
    // eslint-disable-next-line unicorn/consistent-function-scoping -- False positive, `this` is used
    async () => {
      const provider = await this.findCaptchaProvider();
      if (!provider) {
        return null;
      }

      const { config } = provider;
      return { type: config.type, ...('endpoint' in config && { endpoint: config.endpoint }) };
    },
    ['captcha-csp']
  );

  public readonly upsertCaptchaProvider = this.wellKnownCache.mutate(
    // eslint-disable-next-line unicorn/consistent-function-scoping -- False positive, `this` is used
    async (captchaProvider: Pick<CaptchaProvider, 'config'>): Promise<CaptchaProvider> => {
      const existing = await this.findStoredProvider();

      if (existing) {
        return this.updateById(existing.id, captchaProvider, 'replace');
      }

      return this.insert({
        ...captchaProvider,
        id: generateStandardId(),
      });
    },
    ['captcha-csp']
  );

  public readonly deleteCaptchaProvider = this.wellKnownCache.mutate(
    // eslint-disable-next-line unicorn/consistent-function-scoping -- False positive, `this` is used
    async (): Promise<void> => {
      const existing = await this.findStoredProvider();

      if (existing) {
        await this.deleteById(existing.id);
      }
    },
    ['captcha-csp']
  );

  constructor(
    public readonly pool: CommonQueryMethods,
    private readonly wellKnownCache: WellKnownCache
  ) {
    super(pool, CaptchaProviders);
  }

  public readonly findCaptchaProvider = async (): Promise<CaptchaProvider | undefined> => {
    const provider = await this.findStoredProvider();

    // FCaptcha: a stored configuration can outlive the dev feature flag.
    if (!EnvSet.values.isDevFeaturesEnabled && provider?.config.type === CaptchaType.FCaptcha) {
      return;
    }

    return provider;
  };

  private async findStoredProvider() {
    const [, providers] = await this.findAll();

    if (providers.length === 0) {
      return;
    }

    if (providers.length > 1) {
      // Not expected to happen
      throw new Error('Multiple captcha providers are not allowed.');
    }

    return providers[0];
  }
}
