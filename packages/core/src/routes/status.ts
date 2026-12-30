import { timingSafeEqual } from 'node:crypto';

import { trySafe } from '@silverhand/essentials';

import koaGuard from '#src/middleware/koa-guard.js';

import { EnvSet } from '../env-set/index.js';

import type { AnonymousRouter, RouterInitArgs } from './types.js';

const getSingleHeader = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) || value === undefined ? undefined : value;

export const isValidStatusApiKey = (header: string | string[] | undefined) => {
  const key = getSingleHeader(header);
  const { statusApiKey } = EnvSet.values;
  return Boolean(
    statusApiKey &&
      key &&
      trySafe(() => timingSafeEqual(Buffer.from(statusApiKey), Buffer.from(key)))
  );
};

export default function statusRoutes<T extends AnonymousRouter>(
  ...[router, tenant]: RouterInitArgs<T>
) {
  router.get('/status', koaGuard({ status: 204 }), async (ctx, next) => {
    ctx.status = 204;

    if (isValidStatusApiKey(ctx.request.headers['logto-status-api-key'])) {
      ctx.set('logto-tenant-id', tenant.id);
    }

    return next();
  });
}
