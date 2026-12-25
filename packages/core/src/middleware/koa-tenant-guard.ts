import type { TenantTag } from '@logto/schemas';
import type { Middleware } from 'koa';
import { type IRouterParamContext } from 'koa-router';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import type Queries from '#src/tenants/Queries.js';

export type WithTenantTag<ContextT extends IRouterParamContext = IRouterParamContext> = ContextT & {
  /** The current tenant tag, loaded only for Cloud Management API requests. */
  tenantTag?: TenantTag;
};

export default function koaTenantGuard<StateT, ContextT extends IRouterParamContext, BodyT>(
  tenantId: string,
  { tenants }: Queries
): Middleware<StateT, WithTenantTag<ContextT>, BodyT> {
  return async (ctx, next) => {
    const { isCloud } = EnvSet.values;

    if (!isCloud) {
      return next();
    }

    const { isSuspended, tag } = await tenants.findTenantMetadataById(tenantId);

    if (isSuspended) {
      throw new RequestError('subscription.tenant_suspended', 403);
    }

    ctx.tenantTag = tag;
    await next();
  };
}
