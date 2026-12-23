import { adminTenantId, defaultTenantId, TenantTag } from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import {
  createInterceptorsPreset,
  createPool,
  sql,
  type DatabasePoolConnection,
} from '@silverhand/slonik';
import Sinon from 'sinon';

import { EnvSet } from '#src/env-set/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import koaSlonikErrorHandler from '#src/middleware/koa-slonik-error-handler.js';
import koaTenantGuard from '#src/middleware/koa-tenant-guard.js';
import { createDevRetainedUserQueries } from '#src/queries/dev-retained-users.js';
import createTenantQueries from '#src/queries/tenant.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import devRetainedUserRoutes from './dev-retained-users.js';

const path = '/dev-retained-users';
const describeWithDatabase = process.env.CONCURRENCY_TEST_DB_URL ? describe : describe.skip;

// The integration server is self-hosted. Exercise the Cloud routes against CI's seeded Postgres
// database under a real tenant role, rolling back the fixtures and any tenant tag change together.
const withTenant = async (
  tag: TenantTag,
  run: (
    client: ReturnType<typeof createRequester>,
    connection: DatabasePoolConnection
  ) => Promise<void>
) => {
  const pool = await createPool(assertEnv('CONCURRENCY_TEST_DB_URL'), {
    interceptors: createInterceptorsPreset(),
  });
  try {
    await pool.connect(async (connection) => {
      await connection.query(sql`begin`);
      try {
        const role = await connection.oneFirst<string>(sql`
          update tenants set tag = ${tag} where id = ${defaultTenantId} returning db_user
        `);
        await connection.query(
          sql`insert into users (tenant_id, id) values (${adminTenantId}, 'other-user')`
        );
        await connection.query(
          sql`insert into dev_retained_users (tenant_id, user_id) values (${adminTenantId}, 'other-user')`
        );
        await connection.query(sql`set local role ${sql.identifier([role])}`);

        const tenantContext = new MockTenant(undefined, {
          tenants: createTenantQueries(connection),
          devRetainedUsers: createDevRetainedUserQueries(connection),
        });
        const client = createRequester({
          tenantContext,
          middlewares: [koaI18next(), koaErrorHandler(), koaSlonikErrorHandler()],
          authedRoutes: [
            (router) => router.use(koaTenantGuard(defaultTenantId, tenantContext.queries)),
            devRetainedUserRoutes,
          ],
        });
        await run(client, connection);
      } finally {
        await connection.query(sql`rollback`);
      }
    });
  } finally {
    await pool.end();
  }
};

describeWithDatabase('retained Dev users', () => {
  beforeAll(() => {
    Sinon.stub(EnvSet, 'values').value({
      ...EnvSet.values,
      isCloud: true,
      isDevFeaturesEnabled: true,
    });
  });

  afterAll(() => {
    Sinon.restore();
  });

  it('keeps retries idempotent at capacity and frees a spot when the user is deleted', async () => {
    await withTenant(TenantTag.Development, async (client, connection) => {
      const userIds = Array.from({ length: 10 }, (_, index) => `retained-${index}`);
      await connection.query(sql`
        insert into users (id) select unnest(${sql.array([...userIds, 'next-user'], 'text')})
      `);
      const retain = async (userId: string) =>
        client.post(path).send({ userId }).expect(201, { userId });
      await client.get(path).expect(200, { userIds: [] });
      for (const userId of userIds) {
        // eslint-disable-next-line no-await-in-loop -- Fill the soft quota one request at a time.
        await retain(userId);
      }
      await retain('retained-0');
      const conflict = await client.post(path).send({ userId: 'next-user' }).expect(409);
      expect(conflict.body).toMatchObject({ code: 'user.retention_limit_exceeded' });
      await client.get(path).expect(200, { userIds });

      await connection.query(sql`delete from users where id = 'retained-0'`);
      await retain('next-user');
      await client.delete(`${path}/next-user`).expect(204);
      await client.delete(`${path}/next-user`).expect(204);
      await client.get(path).expect(200, { userIds: userIds.slice(1) });
      await retain('next-user');
    });
  });

  it('does not expose or retain a user from another tenant', async () => {
    await withTenant(TenantTag.Development, async (client) => {
      await client.get(path).expect(200, { userIds: [] });
      await client.post(path).send({ userId: 'other-user' }).expect(404);
    });
  });

  it('allows listing and removal but rejects marking users in Production tenants', async () => {
    await withTenant(TenantTag.Production, async (client) => {
      await client.get(path).expect(200, { userIds: [] });
      await client.delete(`${path}/missing`).expect(204);

      const response = await client.post(path).send({ userId: 'missing' }).expect(403);
      expect(response.body).toMatchObject({ code: 'user.retention_requires_dev_tenant' });
    });
  });
});
