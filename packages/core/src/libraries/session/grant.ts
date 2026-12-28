import { deduplicate } from '@silverhand/essentials';
import type { Provider } from 'oidc-provider';

import RequestError from '#src/errors/RequestError/index.js';
import type Queries from '#src/tenants/Queries.js';

import { runNamedTasksWithSummary, serializeErrorCause } from './utils.js';

type GrantRevocationModelName =
  | 'AccessToken'
  | 'RefreshToken'
  | 'AuthorizationCode'
  | 'DeviceCode'
  | 'BackchannelAuthenticationRequest'
  | 'Grant';

const revocationError = (
  succeededModels: GrantRevocationModelName[],
  failedModels: Array<{ name: GrantRevocationModelName; cause: unknown }>
) =>
  new RequestError(
    { code: 'oidc.failed_to_revoke_grant', status: 500 },
    { details: { succeededModels, failedModels } }
  );

/**
 * Revokes all OIDC model records associated with a grant ID.
 *
 * Mark the grant consumed before cleaning up credentials. The OIDC adapter then refuses
 * to load it, but revocation can still find the row and retry failed handlers.
 * If marking fails, stop before deleting anything so the caller can retry the whole chain.
 *
 * Throws `oidc.failed_to_revoke_grant` with:
 * - `details.succeededModels`: model names successfully revoked.
 * - `details.failedModels`: failed model entries with `{ name, cause }`.
 */
export const revokeGrantChain = async (provider: Provider, grantId: string) => {
  try {
    await provider.Grant.adapter.consume(grantId);
  } catch (error: unknown) {
    throw revocationError([], [{ name: 'Grant', cause: serializeErrorCause(error) }]);
  }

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
  ];

  const { succeededNames: succeededModels, failedTasks } = await runNamedTasksWithSummary({
    items: revokeHandlers,
    getName: ({ name }) => name,
    runner: async ({ handler }) => {
      await handler();
    },
    normalizeCause: serializeErrorCause,
  });

  if (failedTasks.length > 0) {
    throw revocationError(succeededModels, failedTasks);
  }

  try {
    await provider.Grant.adapter.destroy(grantId);
  } catch (error: unknown) {
    throw revocationError(succeededModels, [{ name: 'Grant', cause: serializeErrorCause(error) }]);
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

/**
 * Revoke one application's access without signing the user out. On partial failure,
 * `data.details` lists `revokedGrantIds`, `failedRevokeGrants`,
 * `failedSessionAuthorizationRemovalGrants` and `failedSteps` for failed lookups or consent cleanup.
 */
export const createRevokeUserApplication =
  ({ oidcModelInstances, applications }: Queries) =>
  async (provider: Provider, userId: string, applicationId: string) => {
    const revokeGrants = async () => {
      // Include grants marked by a previous attempt that failed to clean up their credentials.
      const grants = await oidcModelInstances.findUserGrantsByClientId(userId, applicationId);
      return revokeUserGrantsByIds(
        provider,
        grants.map(({ id }) => id)
      );
    };

    const removeSessionAuthorizations = async () => {
      // A previous attempt may have revoked the grants but failed to update their sessions.
      const authorizations = await oidcModelInstances.findUserActiveSessionAuthorizations(
        userId,
        applicationId
      );
      const { failedTasks } = await runNamedTasksWithSummary({
        items: [...authorizations],
        getName: ({ sessionUid }) => sessionUid,
        runner: async ({ sessionUid }) =>
          oidcModelInstances.removeUserSessionAuthorization(userId, sessionUid, applicationId),
        normalizeCause: serializeErrorCause,
        concurrency: 5,
      });
      const failedUids = new Set(failedTasks.map(({ name }) => name));
      return {
        failedTasks,
        failedAuthorizations: authorizations.filter(({ sessionUid }) => failedUids.has(sessionUid)),
      };
    };

    const [grantRevocationResult, sessions, consents] = await Promise.allSettled([
      revokeGrants(),
      removeSessionAuthorizations(),
      applications.userConsentOrganizations.deleteAllByApplicationAndUser(applicationId, userId),
    ]);

    // Report lookup failures separately: there are no item IDs to report in that case.
    const failedSteps = Object.entries({
      grants: grantRevocationResult,
      sessions,
      consents,
    }).flatMap(([name, result]) =>
      result.status === 'rejected' ? [{ name, cause: serializeErrorCause(result.reason) }] : []
    );

    const grantSummary =
      grantRevocationResult.status === 'fulfilled' ? grantRevocationResult.value : undefined;
    const allGrantsRevoked = grantSummary?.failedTasks.length === 0;

    // A surviving Grant without a user consent record would be mistaken for a legacy Grant.
    if (allGrantsRevoked) {
      try {
        await applications.userConsentUsers.deleteConsent(applicationId, userId);
      } catch (error: unknown) {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- Append to this request's local failure list.
        failedSteps.push({ name: 'userConsent', cause: serializeErrorCause(error) });
      }
    }

    const failedGrants = grantSummary?.failedTasks ?? [];
    const failedSessions = sessions.status === 'fulfilled' ? sessions.value.failedTasks : [];

    if ([failedSteps, failedGrants, failedSessions].some((failures) => failures.length > 0)) {
      const onlySessionCleanupFailed =
        allGrantsRevoked && failedSteps.every(({ name }) => name === 'sessions');
      const error = new RequestError(
        {
          code: onlySessionCleanupFailed
            ? 'oidc.failed_to_cleanup_session_authorization'
            : 'oidc.failed_to_revoke_grant',
          status: 500,
        },
        {
          details: {
            revokedGrantIds: grantSummary?.succeededNames ?? [],
            failedRevokeGrants: failedGrants.map(({ name: grantId }) => ({ grantId })),
            failedSessionAuthorizationRemovalGrants:
              sessions.status === 'fulfilled' ? sessions.value.failedAuthorizations : [],
            failedSteps: failedSteps.map(({ name }) => name),
          },
        }
      );
      // eslint-disable-next-line @silverhand/fp/no-mutation -- Set cause on the new error to keep diagnostics out of the response.
      error.cause = { failedGrants, failedSessions, failedSteps };
      throw error;
    }
  };
