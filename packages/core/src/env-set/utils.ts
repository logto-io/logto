import path from 'node:path';

import { adminTenantId } from '@logto/schemas';
import { ConsoleLog, type GlobalValues } from '@logto/shared';
import type { Optional } from '@silverhand/essentials';
import { deduplicate, trySafe } from '@silverhand/essentials';
import { z } from 'zod';

import { safeParseJson } from '#src/utils/json.js';

const workflowFilenameGuard = z.string().regex(/^[\w.-]+\.ya?ml$/);
const smokeTestTrustGuard = z
  .object({
    repositoryId: z.string().regex(/^[1-9]\d*$/),
    workflow: workflowFilenameGuard,
    allowedCallers: workflowFilenameGuard.array().optional(),
  })
  .strict();

/** Validate the smoke test configuration once at startup, without logging its contents. */
export const loadSmokeTestTrust = ({
  isCloud,
  smokeTestGithubTrust,
  adminUrlSet,
}: GlobalValues) => {
  if (!isCloud || !smokeTestGithubTrust) {
    return;
  }

  const trust = smokeTestTrustGuard.safeParse(safeParseJson(smokeTestGithubTrust));
  // The implicit localhost URL can also use HTTPS. Never derive the token audience from it.
  const endpoint = process.env.ADMIN_ENDPOINT ? trySafe(() => adminUrlSet.endpoint) : undefined;
  if (trust.success && endpoint?.protocol === 'https:') {
    return { ...trust.data, origin: endpoint.origin };
  }

  new ConsoleLog('env-set').warn(
    trust.success
      ? 'Ignoring `SMOKE_TEST_GITHUB_TRUST` because `ADMIN_ENDPOINT` must be an HTTPS URL.'
      : 'Ignoring invalid `SMOKE_TEST_GITHUB_TRUST`. Expected a numeric `repositoryId` string, a `workflow` filename and an optional `allowedCallers` array of workflow filenames.'
  );
};

export const getTenantEndpoint = (
  id: string,
  { urlSet, adminUrlSet, isDomainBasedMultiTenancy, isPathBasedMultiTenancy }: GlobalValues
): URL => {
  const adminUrl = trySafe(() => adminUrlSet.endpoint);

  if (adminUrl && id === adminTenantId) {
    return adminUrl;
  }

  if (isPathBasedMultiTenancy) {
    return new URL(path.join(urlSet.endpoint.pathname, id), urlSet.endpoint);
  }

  if (!isDomainBasedMultiTenancy) {
    return urlSet.endpoint;
  }

  const tenantUrl = new URL(urlSet.endpoint);
  // eslint-disable-next-line @silverhand/fp/no-mutation
  tenantUrl.hostname = tenantUrl.hostname.replace('*', id);

  return tenantUrl;
};

const getTenantLocalhost = (
  id: string,
  { urlSet, adminUrlSet, isDomainBasedMultiTenancy, isPathBasedMultiTenancy }: GlobalValues
): Optional<URL> => {
  const adminUrl = trySafe(() => adminUrlSet.localhostUrl);

  if (adminUrl && id === adminTenantId) {
    return adminUrl;
  }

  const localhost = trySafe(() => urlSet.localhostUrl);

  if (isPathBasedMultiTenancy && localhost) {
    return new URL(path.join(localhost.pathname, id), localhost);
  }

  if (!isDomainBasedMultiTenancy) {
    return localhost;
  }
};

export const getTenantUrls = (
  id: string,
  globalValues: GlobalValues,
  runtimeEndpoint?: URL
): URL[] => {
  const endpoint = getTenantEndpoint(id, globalValues);
  const localhost = getTenantLocalhost(id, globalValues);

  return deduplicate(
    [runtimeEndpoint?.toString(), endpoint.toString(), localhost?.toString()].filter(
      (value): value is string => typeof value === 'string'
    )
  ).map((element) => new URL(element));
};
