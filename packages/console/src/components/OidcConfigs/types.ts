import { type DemoAppsConfig, type OidcConformanceConfig } from '@logto/schemas';

export type OidcConfigFormData = {
  demoApps?: DemoAppsConfig;
  session: { ttlInDays: number };
  oidcConformance: Required<OidcConformanceConfig>;
};
