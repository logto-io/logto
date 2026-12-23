import { defaultTenantId } from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql } from '@silverhand/slonik';
import { type OpenAPIV3 } from 'openapi-types';

import { deleteUser } from '#src/api/admin-user.js';
import { authedAdminApi } from '#src/api/api.js';
import { registerNewUserUsernamePassword } from '#src/helpers/experience/index.js';
import { OrganizationApiTest, OrganizationInvitationApiTest } from '#src/helpers/organization.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';
import { UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail, generatePassword, generateUsername } from '#src/utils.js';

it('keeps retained user routes and their documentation out of self-hosted Logto', async () => {
  const path = 'dev-retained-users';
  const api = authedAdminApi.extend({ throwHttpErrors: false });
  await expect(api.get(path)).resolves.toHaveProperty('status', 404);
  await expect(api.post(path, { json: { userId: 'test' } })).resolves.toHaveProperty('status', 404);
  await expect(api.delete(`${path}/test`)).resolves.toHaveProperty('status', 404);

  const { paths } = await authedAdminApi
    .get('.well-known/management.openapi.json')
    .json<OpenAPIV3.Document>();
  expect(paths['/api/dev-retained-users']).toBeUndefined();
  expect(paths['/api/dev-retained-users/{userId}']).toBeUndefined();
});

// DEV: Retained test users in companion Dev tenants
devFeatureTest.it('allows sign-up and invitations with all 10 retention spots in use', async () => {
  const pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
  const users = new UserApiTest();
  const organizations = new OrganizationApiTest();
  const invitations = new OrganizationInvitationApiTest();

  try {
    // The self-hosted integration server has no retention endpoints, so seed the same rows directly.
    const retained = await Promise.all(Array.from({ length: 10 }, async () => users.create({})));
    await runAsTenant(pool, defaultTenantId, async (connection) => {
      await connection.query(sql`
        insert into dev_retained_users (user_id)
        select unnest(${sql.array(
          retained.map(({ id }) => id),
          'text'
        )})
      `);
    });

    const userId = await registerNewUserUsernamePassword(generateUsername(), generatePassword());
    await deleteUser(userId);

    const organization = await organizations.create({ name: 'Test organization' });
    const invitee = generateEmail();
    await expect(
      invitations.create({
        organizationId: organization.id,
        invitee,
        expiresAt: Date.now() + 60_000,
      })
    ).resolves.toMatchObject({ invitee });
  } finally {
    await Promise.all([
      users.cleanUp(),
      invitations.cleanUp(),
      organizations.cleanUp(),
      pool.end(),
    ]);
  }
});
