import {
  ConnectorError,
  HostedMessagingError,
  HostedMessagingErrorReason,
} from '@logto/connector-kit';
import {
  BuildIntegrityStatus,
  LicenseEnv,
  LicenseKey,
  ManagementApiScope,
  licenseDeploymentIdGuard,
  licenseQuotaGuard,
  licenseUsageGuard,
  licenseUsageLimitsGuard,
  licenseUsageStatementGuard,
  licenseUsageWarningGuard,
  selfHostedPlanIds,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { type CommonQueryMethods } from '@silverhand/slonik';
import { ResponseError } from '@withtyped/client';
import { z } from 'zod';

import BuildIntegrityChecker from '#src/build-integrity/index.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { createLicenseMessagingClient } from '#src/libraries/hosted-messaging.js';
import LicenseReader, {
  isLicenseUsageReportingEnabled,
  type VerifiedLicense,
} from '#src/license/LicenseReader.js';
import {
  collectLicenseUsage,
  evaluateUsage,
  getLicenseUsageStatement,
  mergeUsageWarnings,
} from '#src/license/usage.js';
import {
  LicenseVerificationError,
  LicenseVerificationErrorCode,
  verifyLicenseKey,
} from '#src/license/verify.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import { createSystemsQuery } from '#src/queries/system.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouter, RouterInitArgs } from './types.js';

/**
 * The license as the Management API exposes it. The installed key itself is never returned, so a
 * caller cannot copy it to another deployment.
 */
const licenseResponseGuard = z.object({
  plan: z.enum(selfHostedPlanIds),
  /** The environment the key was issued for. Not checked against this deployment. */
  env: z.nativeEnum(LicenseEnv),
  /** The effective entitlements: the self-hosted defaults with the key's overrides applied. */
  quota: licenseQuotaGuard,
  expiresAt: z.string(),
  installedAt: z.string(),
  lastRefreshedAt: z.string(),
  graceEndsAt: z.string(),
  refusalReason: z.string().optional(),
  /** The advisory usage limits of the key. An absent limit means the metric is only reported. */
  usageLimits: licenseUsageLimitsGuard.optional(),
  /** The usage of this deployment. Absent when it could not be collected. */
  usage: licenseUsageGuard.optional(),
  /** The usage over the limits, evaluated locally and merged with the license service notices. */
  usageWarnings: licenseUsageWarningGuard.array().optional(),
  /** Whether the license refresh reports usage. Only an environment variable changes it. */
  usageReportingEnabled: z.boolean().optional(),
  /** Whether this deployment runs an official Logto release build. */
  buildIntegrity: z.nativeEnum(BuildIntegrityStatus).optional(),
});

// LOG-14900: confirm the combined summary with the license gateway before release.
const messagingUsageGuard = z.object({
  paidBalanceMicroUsd: z.number(),
  smsDailySpendMicroUsd: z.number(),
  smsDailySpendLimitMicroUsd: z.number().nullable(),
  allowedCountriesCount: z.number(),
  emailDailySpendMicroUsd: z.number(),
  emailDailySpendLimitMicroUsd: z.number().nullable(),
  email: z.object({
    periodStart: z.string().datetime(),
    periodEnd: z.string().datetime(),
    periodUsage: z.number(),
    periodLimit: z.number().nullable(),
    overageCount: z.number(),
    overageCostMicroUsd: z.number(),
    overageMicroUsdPerEmail: z.number(),
  }),
});

/**
 * The usage of the deployment next to the limits of its license, with the warnings it raises.
 * Usage is evaluated locally, so warnings show offline and with reporting disabled too.
 */
const readLicenseUsage = async (license: VerifiedLicense, pool: CommonQueryMethods) => {
  const usageLimits = license.payload.usageLimits ?? {};
  const usage = await collectLicenseUsage(pool);

  return {
    usageLimits,
    ...(usage && { usage }),
    usageWarnings: mergeUsageWarnings(
      usage ? evaluateUsage(usageLimits, usage) : [],
      license.cloudNotices
    ),
    usageReportingEnabled: isLicenseUsageReportingEnabled(),
  };
};

/**
 * A license belongs to a self-hosted deployment: on Cloud the subscription is the entitlement
 * source, and there is nothing for a tenant to install.
 */
const assertNotCloud = () => {
  assertThat(
    !EnvSet.values.isCloud,
    new RequestError({ code: 'request.feature_not_supported', status: 501 })
  );
};

/** The verification failures the submitted key is responsible for. */
const invalidKeyErrorCodes = Object.freeze([
  LicenseVerificationErrorCode.InvalidSignature,
  LicenseVerificationErrorCode.InvalidPayload,
]);

/**
 * Verify a license key against the public key this build trusts and read its claims.
 *
 * A public key this build does not have or cannot use is a server misconfiguration rather than a
 * bad key, so it surfaces as a server error instead of telling the caller their key is invalid.
 *
 * @throws {RequestError} `license.invalid_key` when the key is not signed by a trusted key or its
 * claims are not a license payload.
 */
const readLicensePayload = async (license: string) => {
  try {
    return await verifyLicenseKey(license);
  } catch (error: unknown) {
    if (error instanceof LicenseVerificationError && invalidKeyErrorCodes.includes(error.code)) {
      throw new RequestError({ code: 'license.invalid_key' });
    }

    throw error;
  }
};

export default function systemRoutes<T extends ManagementApiRouter>(
  ...[
    router,
    {
      libraries: { protectedApps },
    },
  ]: RouterInitArgs<T>
) {
  router.get(
    '/systems/application',
    koaManagementApiPermission(ManagementApiScope.ReadTenantSettings),
    koaGuard({
      response: z.object({ protectedApps: z.object({ defaultDomain: z.string() }) }),
      status: [200, 501],
    }),
    async (ctx, next) => {
      const defaultDomain = await protectedApps.getDefaultDomain();

      ctx.body = { protectedApps: { defaultDomain } };

      return next();
    }
  );

  router.get(
    '/systems/license',
    koaManagementApiPermission(ManagementApiScope.ReadTenantSettings),
    koaGuard({
      response: licenseResponseGuard,
      status: [200, 404, 501],
    }),
    async (ctx, next) => {
      assertNotCloud();

      const pool = await EnvSet.sharedPool;
      const license = await LicenseReader.shared.read(pool);

      assertThat(license, new RequestError({ code: 'license.not_installed', status: 404 }));

      void BuildIntegrityChecker.shared.start();
      const buildIntegrity = BuildIntegrityChecker.shared.getStatus();

      ctx.body = {
        plan: license.payload.plan,
        env: license.payload.env,
        quota: license.quota,
        expiresAt: new Date(license.payload.exp * 1000).toISOString(),
        installedAt: license.installedAt,
        lastRefreshedAt: license.lastRefreshedAt,
        graceEndsAt: license.graceEndsAt,
        ...(license.refusalReason && { refusalReason: license.refusalReason }),
        ...(await readLicenseUsage(license, pool)),
        ...(buildIntegrity && { buildIntegrity }),
      };

      return next();
    }
  );

  router.get(
    '/systems/license/usage-statement',
    koaManagementApiPermission(ManagementApiScope.ReadTenantSettings),
    koaGuard({
      response: licenseUsageStatementGuard,
      status: [200, 404, 501],
    }),
    async (ctx, next) => {
      assertNotCloud();

      const pool = await EnvSet.sharedPool;
      const license = await LicenseReader.shared.read(pool);

      assertThat(license, new RequestError({ code: 'license.not_installed', status: 404 }));

      ctx.body = await getLicenseUsageStatement(pool);

      return next();
    }
  );

  // Self-hosted built-in messaging
  if (EnvSet.values.isDevFeaturesEnabled) {
    router.get(
      '/systems/license/messaging-usage',
      koaManagementApiPermission(ManagementApiScope.ReadTenantSettings),
      koaGuard({
        response: messagingUsageGuard,
        status: [200, 403, 404, 429, 501, 502],
      }),
      async (ctx, next) => {
        assertNotCloud();
        const license = await LicenseReader.shared.read(await EnvSet.sharedPool);
        assertThat(license, 'license.not_installed', 404);

        try {
          const client = createLicenseMessagingClient();
          ctx.body = messagingUsageGuard.parse(await client.get('/api/services/usage'));
        } catch (error: unknown) {
          if (
            error instanceof HostedMessagingError &&
            (error.reason === HostedMessagingErrorReason.LicenseInactive ||
              error.reason === HostedMessagingErrorReason.EntitlementRequired)
          ) {
            throw new RequestError(
              { code: 'auth.forbidden', status: 403 },
              { reason: error.reason }
            );
          }

          if (error instanceof ResponseError && (error.status === 401 || error.status === 403)) {
            throw new RequestError({ code: 'auth.forbidden', status: 403 });
          }

          if (error instanceof ConnectorError) {
            throw new RequestError({ code: 'request.rate_limited', status: 429 });
          }

          throw new RequestError({ code: 'request.general', status: 502 });
        }

        return next();
      }
    );
  }

  router.put(
    '/systems/license',
    koaGuard({
      body: z.object({ license: z.string().min(1) }),
      status: [204, 400, 501],
    }),
    async (ctx, next) => {
      assertNotCloud();

      const { license } = ctx.guard.body;
      const { iat, exp } = await readLicensePayload(license);

      // A key past `exp` is a stale copy. An installed key keeps its entitlements past its own
      // expiration, so installing is the one place the claim is checked.
      assertThat(exp * 1000 > Date.now(), new RequestError({ code: 'license.expired_key' }));

      /**
       * The `systems` table is global and revoked from the row-level-security restricted tenant
       * role, so the license is read and written through the shared pool, like
       * `SystemContext`'s provider configs.
       */
      const { findSystemByKey, upsertSystem } = createSystemsQuery(await EnvSet.sharedPool);
      const deploymentIdRecord = await findSystemByKey(LicenseKey.LicenseDeploymentId);
      const deploymentIdResult = licenseDeploymentIdGuard.safeParse(deploymentIdRecord?.value);
      const deploymentId = deploymentIdResult.success
        ? deploymentIdResult.data
        : generateStandardId();

      await upsertSystem(LicenseKey.License, {
        jwt: license,
        installedAt: new Date().toISOString(),
      });
      await upsertSystem(LicenseKey.LicenseRefreshState, {
        lastRefreshedAt: new Date(iat * 1000).toISOString(),
      });
      if (!deploymentIdResult.success) {
        await upsertSystem(LicenseKey.LicenseDeploymentId, deploymentId);
      }
      LicenseReader.shared.invalidate();

      ctx.status = 204;

      return next();
    }
  );
}
