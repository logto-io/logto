import { type DemoAppsConfig, type OidcConformanceConfig } from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';

export type OidcConfigFormData = {
  demoApps: Nullable<DemoAppsConfig>;
  session: { ttlInDays: number };
  oidcConformance: Required<OidcConformanceConfig>;
};
