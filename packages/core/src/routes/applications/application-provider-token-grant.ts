import {
  ApplicationType,
  ConnectorType,
  ManagementApiScope,
  providerToken,
  PredefinedScope,
} from '@logto/schemas';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import koaAuditLog from '#src/middleware/koa-audit-log.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

export default function applicationProviderTokenGrantRoutes<T extends ManagementApiRouter>(
  ...[router, { queries, connectors }]: RouterInitArgs<T>
) {
  // Management API retrieval of stored provider access tokens.
  if (!EnvSet.values.isDevFeaturesEnabled) {
    return;
  }

  const grants = queries.applicationProviderTokenGrants;
  const collection = '/applications/:applicationId/provider-token-grants';
  const member = collection + '/:connectorId';
  const params = z.object({ applicationId: z.string().min(1) });
  const grant = z.object({ connectorId: z.string().min(1) });
  const memberParams = params.merge(grant);
  const assertFirstPartyM2m = async (id: string) => {
    const app = await queries.applications.findApplicationById(id);
    assertThat(
      app.type === ApplicationType.MachineToMachine && !app.isThirdParty,
      'application.invalid_type',
      422
    );
  };

  router.get(
    collection,
    koaManagementApiPermission(ManagementApiScope.ReadApplications),
    koaGuard({ params, response: grant.array(), status: [200, 403, 404, 422] }),
    async (ctx, next) => {
      const { applicationId } = ctx.guard.params;
      await assertFirstPartyM2m(applicationId);
      ctx.body = await grants.list(applicationId);
      return next();
    }
  );

  router.put(
    member,
    koaManagementApiPermission(PredefinedScope.All),
    koaGuard({ params: memberParams, status: [204, 403, 404, 422] }),
    koaAuditLog(queries),
    async (ctx, next) => {
      const { applicationId, connectorId } = ctx.guard.params;
      ctx.createLog(`${providerToken.prefix}.${providerToken.Type.Grant}`).append({
        applicationId,
        connectorId,
        actorId: ctx.auth.id,
        actorType: ctx.auth.type,
      });
      await assertFirstPartyM2m(applicationId);
      const connector = await connectors.getLogtoConnectorById(connectorId);
      assertThat(
        connector.type === ConnectorType.Social && connector.metadata.isTokenStorageSupported,
        'connector.token_storage_not_supported',
        422
      );
      await grants.grant(applicationId, connectorId);
      ctx.status = 204;
      return next();
    }
  );

  router.delete(
    member,
    koaManagementApiPermission(PredefinedScope.All),
    koaGuard({ params: memberParams, status: [204, 403, 404, 422] }),
    koaAuditLog(queries),
    async (ctx, next) => {
      const { applicationId, connectorId } = ctx.guard.params;
      ctx.createLog(`${providerToken.prefix}.${providerToken.Type.Revoke}`).append({
        applicationId,
        connectorId,
        actorId: ctx.auth.id,
        actorType: ctx.auth.type,
      });
      await assertFirstPartyM2m(applicationId);
      await grants.revoke(applicationId, connectorId);
      ctx.status = 204;
      return next();
    }
  );
}
