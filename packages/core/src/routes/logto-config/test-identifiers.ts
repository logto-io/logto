import { PredefinedScope, testIdentifiersConfigGuard } from '@logto/schemas';

import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import { normalizeRecipient } from '#src/sentinel/message-rate-guard.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

/**
 * Routes for emails and phone numbers that use a fixed verification code.
 *
 * Both routes require the `all` scope. The read route intentionally does not accept
 * `read:tenant_settings`, because the codes in its response are enough to sign in.
 */
export default function testIdentifiersRoutes<T extends ManagementApiRouter>(
  ...[router, tenant]: RouterInitArgs<T>
) {
  const { getTestIdentifiersConfig, upsertTestIdentifiersConfig } = tenant.queries.logtoConfigs;

  router.get(
    '/configs/test-identifiers',
    koaManagementApiPermission(PredefinedScope.All),
    koaGuard({ response: testIdentifiersConfigGuard, status: [200] }),
    async (ctx, next) => {
      ctx.body = await getTestIdentifiersConfig();

      return next();
    }
  );

  router.put(
    '/configs/test-identifiers',
    koaGuard({
      body: testIdentifiersConfigGuard,
      response: testIdentifiersConfigGuard,
      status: [200, 422],
    }),
    async (ctx, next) => {
      const { body } = ctx.guard;
      const recipients = body.identifiers.map((identifier) =>
        normalizeRecipient('email' in identifier ? identifier.email : identifier.phone)
      );

      assertThat(
        new Set(recipients).size === recipients.length,
        new RequestError(
          { code: 'request.invalid_input', status: 422 },
          { details: 'Each test identifier must be unique.' }
        )
      );

      await upsertTestIdentifiersConfig(body);
      ctx.body = body;

      return next();
    }
  );
}
