import { type OidcConformanceConfig } from '@logto/schemas';

export type OidcConfigFormData = {
  session: { ttlInDays: number };
  oidcConformance: Required<OidcConformanceConfig>;
};
