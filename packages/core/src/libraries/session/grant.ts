import { deduplicate, trySafe } from '@silverhand/essentials';
import type { Provider } from 'oidc-provider';

import RequestError from '#src/errors/RequestError/index.js';

import { runNamedTasksWithSummary, serializeErrorCause } from './utils.js';

type GrantRevocationModelName =
  | 'AccessToken'
  | 'RefreshToken'
  | 'AuthorizationCode'
  | 'DeviceCode'
  | 'BackchannelAuthenticationRequest'
  | 'Grant';

/**
 * Revokes all OIDC model records associated with a grant ID.
 *
 * Mark the grant consumed before cleaning up credentials. The OIDC adapter then refuses
 * to load it, but revocation can still find the row and retry failed handlers.
 * If marking fails, fall back to the original parallel delete so that a failed refresh
 * token cleanup does not leave the grant usable.
 *
 * Throws `oidc.failed_to_revoke_grant` with:
 * - `details.succeededModels`: model names successfully revoked.
 * - `details.failedModels`: failed model entries with `{ name, cause }`.
 */
export const revokeGrantChain = async (provider: Provider, grantId: string) => {
  const marked = await trySafe(async () => {
    await provider.Grant.adapter.consume(grantId);
    return true;
  });
  const destroyGrant = async () => provider.Grant.adapter.destroy(grantId);
  const revokeHandlers: Array<{
    name: GrantRevocationModelName;
    handler: () => Promise<unknown>;
  }> = [
    { name: 'AccessToken', handler: async () => provider.AccessToken.revokeByGrantId(grantId) },
    { name: 'RefreshToken', handler: async () => provider.RefreshToken.revokeByGrantId(grantId) },
    {
      name: 'AuthorizationCode',
      handler: async () => provider.AuthorizationCode.revokeByGrantId(grantId),
    },
    { name: 'DeviceCode', handler: async () => provider.DeviceCode.revokeByGrantId(grantId) },
    {
      name: 'BackchannelAuthenticationRequest',
      handler: async () => provider.BackchannelAuthenticationRequest.revokeByGrantId(grantId),
    },
    ...(marked ? [] : [{ name: 'Grant' as const, handler: destroyGrant }]),
  ];

  const { succeededNames: succeededModels, failedTasks } = await runNamedTasksWithSummary({
    items: revokeHandlers,
    getName: ({ name }) => name,
    runner: async ({ handler }) => {
      await handler();
    },
    normalizeCause: serializeErrorCause,
  });

  const revocationError = (failedModels: typeof failedTasks) =>
    new RequestError(
      { code: 'oidc.failed_to_revoke_grant', status: 500 },
      { details: { succeededModels, failedModels } }
    );

  if (failedTasks.length > 0) {
    throw revocationError(failedTasks);
  }

  if (marked) {
    try {
      await destroyGrant();
    } catch (error: unknown) {
      throw revocationError([{ name: 'Grant', cause: serializeErrorCause(error) }]);
    }
  }
};

/**
 * Revokes multiple grant chains and returns a batch execution summary.
 *
 * This method does not throw on per-grant failures. Every unique grant ID is attempted,
 * and failures are returned in `failedTasks` with normalized causes.
 *
 * Intended for upstream callers that already validated ownership and expiry, then decide
 * how to handle partial failures based on the returned summary.
 */
export const revokeUserGrantsByIds = async (provider: Provider, grantIds: string[]) => {
  const uniqueGrantIds = deduplicate(grantIds);
  return runNamedTasksWithSummary({
    items: uniqueGrantIds,
    getName: (grantId) => grantId,
    runner: async (grantId) => {
      // Intentionally call `revokeGrantChain` directly instead of `revokeUserGrantById`.
      // Upstream already ensures these grantIds belong to the user and are non-expired.
      await revokeGrantChain(provider, grantId);
    },
    normalizeCause: serializeErrorCause,
    concurrency: 5, // Revoke in parallel with a reasonable concurrency limit
  });
};
