import type { ExtendableContext } from 'koa';

import RequestError from '#src/errors/RequestError/index.js';
import type { ProviderTokenSetSecret } from '#src/libraries/provider-token.js';
import type Libraries from '#src/tenants/Libraries.js';

export const getProviderAccessToken = async (
  ctx: Pick<ExtendableContext, 'set'>,
  providerTokens: Libraries['providerTokens'],
  secret: ProviderTokenSetSecret
) => {
  try {
    return await providerTokens.retrieveAccessToken(secret);
  } catch (error: unknown) {
    // Refresh contention is safe to retry because this request has not called the provider.
    if (
      error instanceof RequestError &&
      error.code === 'request.rate_limited' &&
      error.status === 429
    ) {
      ctx.set('Retry-After', '1');
    }
    throw error;
  }
};
