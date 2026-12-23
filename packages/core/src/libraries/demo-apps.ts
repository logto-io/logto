import {
  adminTenantId,
  demoAppsConfigGuard,
  type DemoAppsConfig,
  LogtoTenantConfigKey,
  TenantTag,
} from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';
import type Queries from '#src/tenants/Queries.js';

/** Check the current setting only on demo requests, including requests on custom domains. */
export const getDemoAppsConfig = async (
  tenantId: string,
  { logtoConfigs, tenants }: Pick<Queries, 'logtoConfigs' | 'tenants'>
): Promise<DemoAppsConfig> => {
  const { rows } = await logtoConfigs.getRowsByKeys([LogtoTenantConfigKey.DemoApps]);
  if (rows[0]) {
    return demoAppsConfigGuard.parse(rows[0].value);
  }

  // Only Cloud tenants use the current tenant tag to resolve an unset preference.
  if (!EnvSet.values.isCloud || tenantId === adminTenantId) {
    return { enabled: true };
  }

  const { tag } = await tenants.findTenantMetadataById(tenantId);
  return { enabled: tag !== TenantTag.Production };
};
