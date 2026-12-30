import {
  type CloudflareData,
  type DefaultDomainConfig,
  type Domain,
  Domains,
  DomainStatus,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { trySafe } from '@silverhand/essentials';
import { RequestError as GotRequestError } from 'got';

import RequestError from '#src/errors/RequestError/index.js';
import { DeletionError } from '#src/errors/SlonikError/index.js';
import { createDomainsQueries } from '#src/queries/domains.js';
import { createLogtoConfigQueries } from '#src/queries/logto-config.js';
import type Queries from '#src/tenants/Queries.js';
import SystemContext from '#src/tenants/SystemContext.js';
import assertThat from '#src/utils/assert-that.js';
import {
  CloudflareRequestError,
  type DeleteCustomHostnameOptions,
  getCustomHostname,
  createCustomHostname,
  deleteCustomHostname,
  getFallbackOrigin,
  getDomainStatusFromCloudflareData,
} from '#src/utils/cloudflare/index.js';
import { isSubdomainOf, supportsDefaultDomainControl } from '#src/utils/domain.js';
import { clearCustomDomainCache } from '#src/utils/tenant.js';

import { cleanupDomains, type DomainCleanupSummary } from './domain.cleanup.js';

// Allow time for a remote deletion to settle before checking it.
const deleteTimeout = 30_000;
const staleAfter = 120_000;

const lockActiveDomains = async (
  domains: Queries['domains'],
  logtoConfigs: Queries['logtoConfigs']
) => {
  const state = await logtoConfigs.lockDomainState();
  const pending = new Set(Object.values(state.pendingDeletions).map(({ domainId }) => domainId));
  const locked = await domains.lockDomains();
  const active = locked.filter(
    ({ id, status }) => status === DomainStatus.Active && !pending.has(id)
  );
  return { state, active, locked };
};

export type DomainLibrary = ReturnType<typeof createDomainLibrary>;

export const createDomainLibrary = (queries: Queries, tenantId: string) => {
  const {
    domains: { updateDomainById, insertDomain, findAllDomains, findDomainById },
  } = queries;

  const getDefaultDomainConfig = queries.wellKnownCache.memoize(
    queries.logtoConfigs.getDefaultDomainConfig,
    ['default-domain']
  );

  const updateDefaultDomainConfig = queries.wellKnownCache.mutate(
    async (config: DefaultDomainConfig) => {
      await queries.pool.transaction(async (connection) => {
        const domains = createDomainsQueries(connection);
        const logtoConfigs = createLogtoConfigQueries(connection, queries.wellKnownCache);
        const { state, active } = await lockActiveDomains(domains, logtoConfigs);
        assertThat(
          config.isDefaultDomainEnabled || active.length > 0,
          'domain.active_custom_domain_required',
          422
        );
        await logtoConfigs.saveDomainState({ ...state, ...config });
      });
    },
    ['default-domain']
  );

  const syncDomainStatusFromCloudflareData = async (
    domain: Domain,
    cloudflareData: CloudflareData
  ): Promise<Domain> => {
    const status = getDomainStatusFromCloudflareData(cloudflareData);
    const {
      verification_errors: verificationErrors,
      ssl: { validation_errors: sslVerificationErrors },
    } = cloudflareData;

    const errorMessage: string = [
      ...(verificationErrors ?? []),
      ...(sslVerificationErrors ?? []).map(({ message }) => message),
    ]
      .filter(Boolean)
      .join('\n');

    return updateDomainById(domain.id, { cloudflareData, errorMessage, status }, 'replace');
  };

  const syncDomainStatus = async (domain: Domain): Promise<Domain> => {
    const { hostnameProviderConfig } = SystemContext.shared;
    assertThat(hostnameProviderConfig, 'domain.not_configured');

    assertThat(domain.cloudflareData, 'domain.cloudflare_data_missing');

    const cloudflareData = await getCustomHostname(
      hostnameProviderConfig,
      domain.cloudflareData.id
    );

    const updatedDomain = await syncDomainStatusFromCloudflareData(domain, cloudflareData);

    await clearCustomDomainCache(domain.domain);
    return updatedDomain;
  };

  const addDomain = async (hostname: string): Promise<Domain> => {
    const { hostnameProviderConfig } = SystemContext.shared;
    assertThat(hostnameProviderConfig, 'domain.not_configured');

    const { blockedDomains } = hostnameProviderConfig;
    assertThat(
      !(blockedDomains ?? []).some(
        (domain) => hostname === domain || isSubdomainOf(hostname, domain)
      ),
      'domain.domain_is_not_allowed'
    );

    const [fallbackOrigin, cloudflareData] = await Promise.all([
      getFallbackOrigin(hostnameProviderConfig),
      createCustomHostname(hostnameProviderConfig, hostname),
    ]);

    const insertedDomain = await insertDomain({
      domain: hostname,
      id: generateStandardId(),
      cloudflareData,
      status: DomainStatus.PendingVerification,
      dnsRecords: [
        {
          type: 'CNAME',
          name: hostname,
          value: fallbackOrigin,
        },
      ],
    });
    await clearCustomDomainCache(hostname);
    return insertedDomain;
  };

  const finishDeletion = async (
    domain: Domain,
    requestIds: readonly string[],
    outcome: 'deleted' | 'failed' | 'active' | 'missing'
  ) => {
    const didDelete = await queries.pool.transaction(async (connection) => {
      const domains = createDomainsQueries(connection);
      const logtoConfigs = createLogtoConfigQueries(connection, queries.wellKnownCache);
      const state = await logtoConfigs.lockDomainState();
      const entries = Object.entries(state.pendingDeletions);
      const current = entries.filter(([, { domainId }]) => domainId === domain.id);
      // A status check may finish after a retry. Never use an old 404 to finalize a newer request.
      if (
        outcome === 'missing' &&
        (current.length === 0 || current.some(([key]) => !requestIds.includes(key)))
      ) {
        return false;
      }

      const deleted = outcome === 'deleted' || outcome === 'missing';
      if (deleted) {
        await domains.deleteDomainById(domain.id);
      }
      const pendingDeletions = Object.fromEntries(
        entries.filter(([key, { domainId }]) =>
          deleted ? domainId !== domain.id : !requestIds.includes(key)
        )
      );
      await logtoConfigs.saveDomainState({ ...state, pendingDeletions });
      return deleted;
    });
    if (didDelete) {
      await clearCustomDomainCache(domain.domain);
    }
    return didDelete;
  };

  // Reserve first so other deletions and toggles cannot rely on this host while Cloudflare
  // is processing the request. No database connection or row lock spans the network call.
  const removeDomain = async (
    domain: Domain,
    removeRemote?: (options?: DeleteCustomHostnameOptions) => Promise<void>
  ) => {
    if (!supportsDefaultDomainControl(tenantId)) {
      await removeRemote?.();
      await queries.domains.deleteDomainById(domain.id);
      await clearCustomDomainCache(domain.domain);
      return;
    }

    const requestId = generateStandardId();
    await queries.pool.transaction(async (connection) => {
      const domains = createDomainsQueries(connection);
      const logtoConfigs = createLogtoConfigQueries(connection, queries.wellKnownCache);
      const { state, active, locked } = await lockActiveDomains(domains, logtoConfigs);
      // On retry, a pending deletion excludes the target from `active` even if it is still active.
      const target = locked.find(({ id }) => id === domain.id);
      assertThat(target, new DeletionError(Domains.table, domain.id));
      assertThat(
        state.isDefaultDomainEnabled ||
          target.status !== DomainStatus.Active ||
          active.some(({ id }) => id !== target.id),
        'domain.active_custom_domain_required',
        422
      );
      await logtoConfigs.saveDomainState({
        ...state,
        pendingDeletions: {
          ...state.pendingDeletions,
          [requestId]: { domainId: domain.id, createdAt: Date.now() },
        },
      });
    });

    const signal = AbortSignal.timeout(deleteTimeout);
    try {
      // A retry could mask an uncertain outcome with a 4xx and release the reservation.
      await removeRemote?.({ signal, retry: { limit: 0 } });
    } catch (error: unknown) {
      // A timeout, network error or 5xx can follow a successful deletion. Let status
      // sync confirm the outcome before counting this domain as active again.
      const uncertain =
        signal.aborted ||
        error instanceof GotRequestError ||
        (error instanceof CloudflareRequestError && error.upstreamStatus >= 500);
      if (!uncertain) {
        await trySafe(async () => finishDeletion(domain, [requestId], 'failed'));
      }
      throw error;
    }
    await finishDeletion(domain, [requestId], 'deleted');
  };

  const deleteDomain = async (id: string) => {
    const { hostnameProviderConfig } = SystemContext.shared;
    assertThat(hostnameProviderConfig, 'domain.not_configured');

    const domain = await findDomainById(id);

    await removeDomain(domain, async (options) => {
      if (!domain.cloudflareData?.id) {
        return;
      }

      try {
        await deleteCustomHostname(hostnameProviderConfig, domain.cloudflareData.id, options);
      } catch (error: unknown) {
        // Ignore not found error, since we are deleting the domain anyway
        if (!(error instanceof RequestError) || error.code !== 'domain.cloudflare_not_found') {
          throw error;
        }
      }
    });
  };

  const syncDomainStatuses = async (domains: readonly Domain[]) => {
    if (!supportsDefaultDomainControl(tenantId) || domains.length === 0) {
      return Promise.all(domains.map(async (domain) => syncDomainStatus(domain)));
    }

    // Snapshot the stale request IDs before the normal provider lookups. Age alone
    // cannot tell us whether the remote hostname was deleted.
    const cutoff = Date.now() - staleAfter;
    const pending = Object.entries(await queries.logtoConfigs.getPendingDomainDeletions());
    const synced = await Promise.all(
      domains.map(async (domain) => {
        const staleIds = pending
          .filter(([, { domainId, createdAt }]) => domainId === domain.id && createdAt <= cutoff)
          .map(([key]) => key);
        if (staleIds.length === 0) {
          return syncDomainStatus(domain);
        }

        try {
          const updated = await syncDomainStatus(domain);
          if (updated.status === DomainStatus.Active) {
            await finishDeletion(domain, staleIds, 'active');
          }
          return updated;
        } catch (error: unknown) {
          if (!(error instanceof RequestError) || error.code !== 'domain.cloudflare_not_found') {
            throw error;
          }
          const deleted = await finishDeletion(domain, staleIds, 'missing');
          if (!deleted) {
            // A concurrent retry may have removed the row or replaced the reservation.
            const current = await queries.domains.findDomain(domain.domain);
            return current?.id === domain.id ? current : undefined;
          }
        }
      })
    );
    return synced.filter((domain) => domain !== undefined);
  };

  return {
    getDefaultDomainConfig,
    updateDefaultDomainConfig,
    syncDomainStatuses,
    addDomain,
    deleteDomain,
    cleanupDomains: async (staleDays: number): Promise<DomainCleanupSummary> =>
      cleanupDomains(staleDays, {
        findAllDomains,
        removeLocalDomain: removeDomain,
        deleteDomain,
        syncDomainStatusFromCloudflareData,
      }),
  };
};
