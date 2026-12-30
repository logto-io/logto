import { type CloudflareData, type Domain, DomainStatus } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';

import RequestError from '#src/errors/RequestError/index.js';
import SystemContext from '#src/tenants/SystemContext.js';
import assertThat from '#src/utils/assert-that.js';
import {
  getCustomHostname,
  getDomainStatusFromCloudflareData,
} from '#src/utils/cloudflare/index.js';

export type DomainCleanupSummary = {
  scannedCount: number;
  deletedCount: number;
  skippedActiveCount: number;
  failedCount: number;
};

type CleanupActions = {
  findAllDomains: () => Promise<readonly Domain[]>;
  removeLocalDomain: (domain: Domain) => Promise<void>;
  deleteDomain: (id: string) => Promise<void>;
  syncDomainStatusFromCloudflareData: (domain: Domain, data: CloudflareData) => Promise<Domain>;
};

export const cleanupDomains = async (
  staleDays: number,
  {
    findAllDomains,
    removeLocalDomain,
    deleteDomain,
    syncDomainStatusFromCloudflareData,
  }: CleanupActions
): Promise<DomainCleanupSummary> => {
  const { hostnameProviderConfig } = SystemContext.shared;
  assertThat(hostnameProviderConfig, 'domain.not_configured');

  const getCurrentData = async (domain: Domain) => {
    if (!domain.cloudflareData) {
      return;
    }

    try {
      return await getCustomHostname(hostnameProviderConfig, domain.cloudflareData.id);
    } catch (error: unknown) {
      if (!(error instanceof RequestError) || error.code !== 'domain.cloudflare_not_found') {
        throw error;
      }
    }
  };

  const staleBefore = Date.now() - staleDays * 24 * 60 * 60 * 1000;
  const domains = await findAllDomains();
  const summary: DomainCleanupSummary = {
    scannedCount: domains.length,
    deletedCount: 0,
    skippedActiveCount: 0,
    failedCount: 0,
  };

  // Process domains sequentially to avoid Cloudflare rate limits.
  /* eslint-disable no-await-in-loop, @silverhand/fp/no-mutation -- Each iteration updates the local summary before the next request. */
  for (const domain of domains) {
    try {
      const cloudflareData = await getCurrentData(domain);
      if (!cloudflareData) {
        // An orphan or an already removed hostname only needs local cleanup.
        await removeLocalDomain(domain);
        summary.deletedCount += 1;
      } else if (getDomainStatusFromCloudflareData(cloudflareData) === DomainStatus.Active) {
        await trySafe(async () => syncDomainStatusFromCloudflareData(domain, cloudflareData));
        summary.skippedActiveCount += 1;
      } else if (domain.createdAt < staleBefore) {
        await deleteDomain(domain.id);
        summary.deletedCount += 1;
      }
    } catch {
      summary.failedCount += 1;
    }
  }
  /* eslint-enable no-await-in-loop, @silverhand/fp/no-mutation */

  return summary;
};
