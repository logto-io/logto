import {
  type BuildIntegrityStatus,
  type LicenseEnv,
  type LicenseQuota,
  type LicenseUsageWarning,
  type SelfHostedPlanId,
} from '@logto/schemas';

/**
 * The license installed on a self-hosted deployment, as `GET /api/systems/license` returns it.
 *
 * The key itself is never returned, so Console cannot copy it off the deployment.
 */
export type License = {
  /** The plan the license grants. */
  plan: SelfHostedPlanId;
  /** The environment the installed key was issued for, as the customer declared it. */
  env: LicenseEnv;
  /** The key's quota with OSS defaults filled in; grace expiry has not been applied. */
  quota: LicenseQuota;
  /** When the installed key expires, in ISO 8601 format. */
  expiresAt: string;
  /** When the key was installed on this deployment, in ISO 8601 format. */
  installedAt: string;
  /** When the deployment last refreshed the key successfully, in ISO 8601 format. */
  lastRefreshedAt: string;
  /** When the deployment stops honoring the license after unsuccessful refreshes, in ISO 8601 format. */
  graceEndsAt: string;
  /** Why the last refresh was refused by the license service, if applicable. */
  refusalReason?: string;
  /** The metrics above their limits, evaluated locally and merged with the license service notices. */
  usageWarnings?: LicenseUsageWarning[];
  /** Whether this deployment matches an official Logto release build. */
  buildIntegrity?: BuildIntegrityStatus;
};
